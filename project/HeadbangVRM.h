#pragma once

#include "IPlug_include_in_plug_hdr.h"
#include "IPlugQueue.h"
#include <fstream>
#include <mutex>
#include <atomic>
#include <string>

using namespace iplug;

const int kNumPresets = 1;

enum EParams
{
  kParamKickNote = 0,
  kParamDivision,
  kParamSensitivity,
  kNumParams
};

enum EMsgTagsToUI
{
  kMsgTagTransport = 0,
  kMsgTagKick,
  kMsgTagInit,
  kMsgTagParamUpdate,
};

enum EMsgTagsToPlugin
{
  kMsgTagParamChange = 0,
  kMsgTagVrmPath,
  kMsgTagVrmaPath,
  kMsgTagDebugLog,
};

struct UIMsg
{
  int  tag;
  char json[256];
};

class HeadbangVRM final : public Plugin
{
public:
  HeadbangVRM(const InstanceInfo& info);

  void ProcessBlock(sample** inputs, sample** outputs, int nFrames) override;
  void ProcessMidiMsg(const IMidiMsg& msg) override;
  void OnParamChange(int paramIdx) override;
  void OnUIOpen() override;
  void OnUIClose() override;
  void OnIdle() override;

  bool SerializeState(IByteChunk& chunk) const override;
  int  UnserializeState(const IByteChunk& chunk, int startPos) override;

  bool OnMessage(int msgTag, int ctrlTag, int dataSize, const void* pData) override;

private:
  void QueueJSON(int msgTag, const char* jsonPayload);
  void SendJSONToUI(int msgTag, const char* jsonPayload);
  void PushAllParams();

  double mLastBpm    = 0.0;
  double mLastPpqPos = 0.0;
  bool   mIsPlaying  = false;
  std::atomic<int> mKickNote { 36 };

  std::string mVrmPath;
  std::string mVrmaPath;
  mutable std::mutex mPathMutex;

  int  mTransportCounter = 0;
  static constexpr int kTransportInterval = 64;

  IPlugQueue<UIMsg> mUIQueue { 64 };

  std::ofstream mLogFile;
  std::string   mLogPath;
  std::atomic<int> mDroppedMsgCount { 0 };
};
