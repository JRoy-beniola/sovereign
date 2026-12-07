# Sovereign Edge Android v0.1 — unvalidated scaffold

Open this directory as the Android Studio project. Install SDK Platform 36 and Platform Tools. Use a JDK 17 toolchain (Android Studio's Gradle JDK may run the build; install JDK 17 if requested). On Windows run bootstrap.ps1 to generate the Gradle wrapper using a checksum-verified official Gradle distribution. The binary wrapper is not committed. CI uses Gradle 8.13 directly. No APK or device test is claimed until build and physical deployment pass.

Model import: obtain the CPU/GPU-compatible gemma3-1b-it-int4.litertlm from https://huggingface.co/litert-community/Gemma3-1B-IT, accept applicable license, copy to phone Downloads, choose Import local model. Gallery's app-private model cache is not shared. Import copies into private storage. Do not use a Tensor NPU-specific build. This version requests GPU or CPU, not NPU; verify backend telemetry separately. No automatic cloud or CPU fallback. No internet permission intended; CI checks the merged manifest.

Test manual fixture path first, then generate proposals using synthetic tasks, then revoke and recheck. Revocation persists in local preferences; clearing app data resets the fixture. No real effects, network server, signing, secure enclave, model attestation, constrained decoder or hostile-OS resistance implemented. The current parser rejects malformed, duplicate or noncanonical fields. Strict schema does not establish semantic fidelity. User confirms exact action in a future build before signing. Model inference runs on a single worker, with a fresh engine per request; timing includes initialization/close. No energy or TTFT claim. All personal data must remain synthetic.

LiteRT-LM reference: https://developers.google.com/edge/litert-lm/android
