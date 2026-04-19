cmake_minimum_required(VERSION 3.14)
project(HeadbangVRM VERSION 1.0.0)

if(NOT DEFINED IPLUG2_DIR)
  set(IPLUG2_DIR "C:/Dev/iPlug2" CACHE PATH "iPlug2 root directory")
endif()

include(${IPLUG2_DIR}/iPlug2.cmake)
find_package(iPlug2 REQUIRED)

# UTF-8 ソースファイルを MSVC で正しく扱う
if(MSVC)
  add_compile_options(/utf-8)
endif()

# ------------------------------------------------------------------
# フロントエンドビルド（Vite → resources/web/dist/）
# ------------------------------------------------------------------
find_program(PNPM_EXECUTABLE pnpm)
if(PNPM_EXECUTABLE)
  set(PKG_MANAGER "${PNPM_EXECUTABLE}")
else()
  find_program(NPM_EXECUTABLE npm REQUIRED)
  set(PKG_MANAGER "${NPM_EXECUTABLE}")
endif()

add_custom_target(web_build ALL
  COMMAND "${CMAKE_CURRENT_SOURCE_DIR}/build_web.bat"
  COMMENT "Building frontend assets (Vite)"
)

# ------------------------------------------------------------------
# VST3 プラグイン
# ------------------------------------------------------------------
iplug_add_plugin(HeadbangVRM
  SOURCES
    HeadbangVRM.cpp
    HeadbangVRM.h
    config.h
    resources/resource.h
  UI WEBVIEW
  FORMATS VST3
)

# フロントエンドビルドを先に実行
add_dependencies(HeadbangVRM-vst3 web_build)

# ビルド後に dist/ の中身をバンドルリソースとデプロイ先の両方へコピー
add_custom_command(TARGET HeadbangVRM-vst3 POST_BUILD
  COMMAND "${CMAKE_COMMAND}" -E copy_directory
    "${CMAKE_CURRENT_SOURCE_DIR}/resources/web/dist"
    "$<TARGET_FILE_DIR:HeadbangVRM-vst3>/Resources/web"
  COMMAND "${CMAKE_COMMAND}" -E copy_directory
    "${CMAKE_CURRENT_SOURCE_DIR}/resources/web/dist"
    "${IPLUG_VST3_DEPLOY_PATH}/HeadbangVRM.vst3/Contents/x86_64-win/Resources/web"
  COMMENT "Copying web assets into plugin bundle"
)
