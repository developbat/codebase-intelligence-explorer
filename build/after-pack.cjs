const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function clean(directory) {
  let entries = [];
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (
      entry.name.startsWith("._") ||
      entry.name === ".DS_Store" ||
      entry.name === "__MACOSX"
    ) {
      fs.rmSync(absolute, { recursive: true, force: true });
      continue;
    }
    if (entry.isDirectory()) clean(absolute);
  }
}

const UNUSED_USAGE_KEYS = [
  "NSBluetoothAlwaysUsageDescription",
  "NSBluetoothPeripheralUsageDescription",
  "NSCameraUsageDescription",
  "NSMicrophoneUsageDescription",
  "NSAppleMusicUsageDescription",
  "NSAppleEventsUsageDescription",
  "NSDocumentsFolderUsageDescription",
  "NSDownloadsFolderUsageDescription",
  "NSDesktopFolderUsageDescription",
  "NSPhotoLibraryUsageDescription",
  "NSPhotoLibraryAddUsageDescription",
  "NSRemovableVolumesUsageDescription",
  "NSFileProviderDomainUsageDescription",
];

function stripUnusedUsageKeys(appOutDir) {
  let entries = [];
  try {
    entries = fs.readdirSync(appOutDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.endsWith(".app")) continue;
    const plist = path.join(appOutDir, entry.name, "Contents", "Info.plist");
    if (!fs.existsSync(plist)) continue;
    for (const key of UNUSED_USAGE_KEYS) {
      try {
        execFileSync("plutil", ["-remove", key, plist], { stdio: "ignore" });
      } catch {
        // The key is absent; nothing to remove.
      }
    }
  }
}

module.exports = async function afterPack(context) {
  clean(context.appOutDir);
  if (context.electronPlatformName === "darwin") {
    stripUnusedUsageKeys(context.appOutDir);
  }
};
