#define PLUG_NAME "VRM HEADBANGER"
#define PLUG_MFR "503 bad gateway"
#define PLUG_VERSION_HEX 0x00010000
#define PLUG_VERSION_STR "1.0.0"
#define PLUG_UNIQUE_ID 'HBVR'
#define PLUG_MFR_ID '503B'
#define PLUG_URL_STR "https://503badgateway.example.com"
#define PLUG_EMAIL_STR "info@503badgateway.example.com"
#define PLUG_COPYRIGHT_STR "Copyright 2025 503 bad gateway"
#define PLUG_CLASS_NAME HeadbangVRM

#define BUNDLE_NAME "HeadbangVRM"
#define BUNDLE_MFR "503badgateway"
#define BUNDLE_DOMAIN "com"

#define SHARED_RESOURCES_SUBPATH "HeadbangVRM"

#define PLUG_CHANNEL_IO "1-1"

#define PLUG_LATENCY 0
#define PLUG_TYPE 0
#define PLUG_DOES_MIDI_IN 1
#define PLUG_DOES_MIDI_OUT 1
#define PLUG_DOES_MPE 0
#define PLUG_DOES_STATE_CHUNKS 1
#define PLUG_HAS_UI 1
#define PLUG_WIDTH 800
#define PLUG_HEIGHT 600
#define PLUG_FPS 60
#define PLUG_SHARED_RESOURCES 0
#define PLUG_HOST_RESIZE 1

#define VST3_SUBCATEGORY "Fx"

#define AUV2_ENTRY HeadbangVRM_Entry
#define AUV2_ENTRY_STR "HeadbangVRM_Entry"
#define AUV2_FACTORY HeadbangVRM_Factory
#define AUV2_VIEW_CLASS HeadbangVRM_View
#define AUV2_VIEW_CLASS_STR "HeadbangVRM_View"

#define AAX_TYPE_IDS 'HBVR'
#define AAX_TYPE_IDS_AUDIOSUITE 'HBVA'
#define AAX_PLUG_MFR_STR "503badgateway"
#define AAX_PLUG_NAME_STR "VRM HEADBANGER\nHBVR"
#define AAX_PLUG_CATEGORY_STR "Effect"
#define AAX_DOES_AUDIOSUITE 0

#define APP_NUM_CHANNELS 1
#define APP_N_VECTOR_WAIT 0
#define APP_MULT 1
#define APP_COPY_AUV3 0
#define APP_SIGNAL_VECTOR_SIZE 64
