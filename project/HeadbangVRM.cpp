#include "HeadbangVRM.h"
#include "IPlug_include_in_plug_src.h"
#include "IPlugPaths.h"
#include <shlobj.h>

HeadbangVRM::HeadbangVRM(const InstanceInfo& info)
: Plugin(info, MakeConfig(kNumParams, kNumPresets))
{
  GetParam(kParamKickNote)->InitInt("Kick MIDI Note", 36, 0, 127);
  GetParam(kParamDivision)->InitEnum("Division", 1, {"1/1", "1/2", "1/4"});
  GetParam(kParamSensitivity)->InitDouble("Sensitivity", 1.5, 0.2, 5.0, 0.1, "hits/sec");

  // ログファイルパスを起動時に一度だけ解決してキャッシュ
  char desktopPath[MAX_PATH] = {};
  if (SUCCEEDED(SHGetFolderPathA(nullptr, CSIDL_DESKTOPDIRECTORY, nullptr, 0, desktopPath)))
    mLogPath = std::string(desktopPath) + "\\HeadbangVRM_debug.log";

  SetEnableDevTools(true);

  mEditorInitFunc = [&]() {
    SetWebViewBounds(0, 0, static_cast<float>(GetEditorWidth()), static_cast<float>(GetEditorHeight()));
    WDL_String path;
    PluginPath(path, gHINSTANCE);
    path.Append("Resources\\web\\index.html");
    LoadFile(path.Get(), nullptr);
    EnableScroll(false);
  };
}

void HeadbangVRM::ProcessBlock(sample** inputs, sample** outputs, int nFrames)
{
  // 1ch スルー
  for (int c = 0; c < NOutChansConnected(); ++c)
  {
    int ic = c < NInChansConnected() ? c : 0;
    memcpy(outputs[c], inputs[ic], nFrames * sizeof(sample));
  }

  // ProcessMidiMsg が使う PPQ を毎ブロック更新（early return より前）
  mLastPpqPos = GetPPQPos();

  if (++mTransportCounter < kTransportInterval)
    return;
  mTransportCounter = 0;

  const double bpm    = GetTempo();
  const double ppqPos = mLastPpqPos;
  const bool playing  = GetTransportIsRunning();

  if (bpm != mLastBpm || playing != mIsPlaying || playing)
  {
    char buf[256];
    std::snprintf(buf, sizeof(buf),
      "{\"bpm\":%.3f,\"ppq\":%.6f,\"playing\":%s}",
      bpm, ppqPos, playing ? "true" : "false");
    QueueJSON(kMsgTagTransport, buf);

    mLastBpm   = bpm;
    mIsPlaying = playing;
  }
}

void HeadbangVRM::ProcessMidiMsg(const IMidiMsg& msg)
{
  if (msg.StatusMsg() == IMidiMsg::kNoteOn && msg.Velocity() > 0)
  {
    if (msg.NoteNumber() == mKickNote.load(std::memory_order_relaxed))
    {
      char buf[128];
      std::snprintf(buf, sizeof(buf),
        "{\"velocity\":%d,\"ppq\":%.6f}",
        msg.Velocity(), mLastPpqPos);
      QueueJSON(kMsgTagKick, buf);
    }
  }
  SendMidiMsg(msg);
}

void HeadbangVRM::OnParamChange(int paramIdx)
{
  if (paramIdx == kParamKickNote)
    mKickNote.store(static_cast<int>(GetParam(kParamKickNote)->Value()), std::memory_order_relaxed);

  static const double kDivVals[] = { 1.0, 0.5, 0.25 };
  char buf[128];
  const char* name = nullptr;
  double value = GetParam(paramIdx)->Value();

  switch (paramIdx)
  {
    case kParamKickNote:
      name = "kickNote";
      break;
    case kParamDivision:
      name = "division";
      value = kDivVals[static_cast<int>(value) < 3 ? static_cast<int>(value) : 1];
      break;
    case kParamSensitivity:
      name = "sensitivity";
      break;
    default: return;
  }

  std::snprintf(buf, sizeof(buf),
    "{\"name\":\"%s\",\"value\":%.4f}", name, value);
  // OnParamChange は UI スレッドから呼ばれるため SendJSONToUI で直接送信。
  // QueueJSON（SPSC オーディオスレッドプロデューサー専用）を使ってはいけない。
  SendJSONToUI(kMsgTagParamUpdate, buf);
}

bool HeadbangVRM::SerializeState(IByteChunk& chunk) const
{
  if (!SerializeParams(chunk)) return false;
  std::lock_guard<std::mutex> lock(mPathMutex);
  chunk.PutStr(mVrmPath.c_str());
  chunk.PutStr(mVrmaPath.c_str());
  return true;
}

int HeadbangVRM::UnserializeState(const IByteChunk& chunk, int startPos)
{
  int pos = UnserializeParams(chunk, startPos);

  WDL_String path;
  pos = chunk.GetStr(path, pos);
  if (pos < 0) return startPos;
  {
    std::lock_guard<std::mutex> lock(mPathMutex);
    mVrmPath = path.Get();
  }

  pos = chunk.GetStr(path, pos);
  if (pos < 0) return startPos;
  {
    std::lock_guard<std::mutex> lock(mPathMutex);
    mVrmaPath = path.Get();
  }
  return pos;
}

bool HeadbangVRM::OnMessage(int msgTag, int ctrlTag, int dataSize, const void* pData)
{
  if (!pData || dataSize <= 0) return false;

  std::string json(static_cast<const char*>(pData), dataSize);

  switch (msgTag)
  {
    case kMsgTagParamChange:
    {
      // 簡易パース: {"name":"kickNote","value":36}
      auto findVal = [&](const char* key) -> double {
        auto p = json.find(key);
        if (p == std::string::npos) return -1.0;
        auto colon = json.find(':', p);
        if (colon == std::string::npos) return -1.0;
        try { return std::stod(json.substr(colon + 1)); }
        catch (...) { return -1.0; }
      };

      if (json.find("\"kickNote\"") != std::string::npos) {
        double v = findVal("\"value\"");
        if (v >= 0) SetParameterValue(kParamKickNote,
          GetParam(kParamKickNote)->ToNormalized(v));
      } else if (json.find("\"division\"") != std::string::npos) {
        double v = findVal("\"value\"");
        if (v > 0) {
          int idx = (v >= 0.99) ? 0 : (v >= 0.49) ? 1 : 2;
          SetParameterValue(kParamDivision,
            GetParam(kParamDivision)->ToNormalized(idx));
        }
      } else if (json.find("\"sensitivity\"") != std::string::npos) {
        double v = findVal("\"value\"");
        if (v >= 0) SetParameterValue(kParamSensitivity,
          GetParam(kParamSensitivity)->ToNormalized(v));
      }
      break;
    }
    case kMsgTagVrmPath:
    {
      std::lock_guard<std::mutex> lock(mPathMutex);
      mVrmPath = json;
      break;
    }
    case kMsgTagVrmaPath:
    {
      std::lock_guard<std::mutex> lock(mPathMutex);
      mVrmaPath = json;
      break;
    }
    case kMsgTagDebugLog:
    {
      if (mLogPath.empty()) break;
      // mLogFile は append モードで開きっぱなしにして毎行のopen/closeを回避
      if (!mLogFile.is_open())
        mLogFile.open(mLogPath, std::ios::app);
      if (mLogFile.is_open())
        mLogFile << json << "\n";
      break;
    }
  }
  return true;
}

void HeadbangVRM::QueueJSON(int msgTag, const char* jsonPayload)
{
  UIMsg msg;
  msg.tag = msgTag;
  std::strncpy(msg.json, jsonPayload, sizeof(msg.json) - 1);
  msg.json[sizeof(msg.json) - 1] = '\0';
  if (!mUIQueue.Push(msg))
  {
    // キューが満杯（UI スレッド遅延中）。ログはオーディオスレッド非安全なので
    // atomic カウンタに記録し、OnIdle でまとめて書き出す。
    ++mDroppedMsgCount;
  }
}

void HeadbangVRM::OnUIOpen()
{
  // エディタ再開時に前回残留した古いメッセージを捨ててからパラメータを送信
  UIMsg flush;
  while (mUIQueue.Pop(flush)) {}

  Plugin::OnUIOpen();
  PushAllParams();
}

void HeadbangVRM::OnUIClose()
{
  Plugin::OnUIClose();
  // ログファイルを閉じてエディタ非表示中のファイルハンドル保持を解消
  if (mLogFile.is_open()) mLogFile.close();
}

void HeadbangVRM::OnIdle()
{
  UIMsg msg;
  while (mUIQueue.Pop(msg))
  {
    SendJSONToUI(msg.tag, msg.json);
  }

  int dropped = mDroppedMsgCount.exchange(0);
  if (dropped > 0 && mLogFile.is_open())
  {
    char buf[128];
    std::snprintf(buf, sizeof(buf), "[WARN] UIQueue full: %d msg(s) dropped", dropped);
    mLogFile << buf << "\n";
  }
}

void HeadbangVRM::SendJSONToUI(int msgTag, const char* jsonPayload)
{
  SendArbitraryMsgFromDelegate(msgTag,
    static_cast<int>(std::strlen(jsonPayload)), jsonPayload);
}

void HeadbangVRM::PushAllParams()
{
  static const double kDivVals[] = { 1.0, 0.5, 0.25 };
  int divIdx = static_cast<int>(GetParam(kParamDivision)->Value());
  double divVal = kDivVals[divIdx < 3 ? divIdx : 1];

  char buf[256];
  std::snprintf(buf, sizeof(buf),
    "{\"kickNote\":%d,\"division\":%.2f,\"sensitivity\":%.2f}",
    static_cast<int>(GetParam(kParamKickNote)->Value()),
    divVal,
    GetParam(kParamSensitivity)->Value());
  SendJSONToUI(kMsgTagInit, buf);
}
