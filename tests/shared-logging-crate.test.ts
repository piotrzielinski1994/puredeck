import { describe, expect, it } from "vitest";
import { readRepoFile } from "./helpers/source-scan";

function tomlSection(manifest: string, header: string): string {
  const lines = manifest.split("\n");
  const start = lines.findIndex((line) => line.trim() === header);
  if (start < 0) {
    return "";
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.trim().startsWith("["));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n");
}

describe("pure-logging crate adoption (R2 AC-008 / TC-009)", () => {
  it("should depend on pure-logging at tag pure-logging-v0.2.0 on every platform and drop chrono if the app adopts the shared crate", () => {
    const manifest = readRepoFile("src-tauri/Cargo.toml");
    const dependencies = tomlSection(manifest, "[dependencies]");

    expect(dependencies).toMatch(
      /^pure-logging\s*=\s*\{[^}]*git\s*=\s*"https:\/\/github\.com\/piotrzielinski1994\/pureui"[^}]*\}/m,
    );
    expect(dependencies).toMatch(
      /^pure-logging\s*=\s*\{[^}]*tag\s*=\s*"pure-logging-v0\.2\.0"[^}]*\}/m,
    );
    expect(dependencies).toMatch(/^tauri-plugin-log\s*=/m);
    expect(manifest).not.toMatch(/^chrono\s*=/m);
    expect(readRepoFile("src-tauri/Cargo.lock")).toMatch(
      /^name = "pure-logging"$/m,
    );
  });
});

describe("thin logging.rs wrappers (R2 AC-009 / TC-010)", () => {
  it("should keep only the LogConfig const and the init and log_message wrappers in logging.rs if the crate owns logging setup", () => {
    const source = readRepoFile("src-tauri/src/logging.rs");

    expect(source).not.toMatch(
      /fn launch_log_name|fn current_launch_log_name|Builder::new|match level/,
    );
    expect(source).toMatch(/\bconst LOGGING:\s*(pure_logging::)?LogConfig\b/);
    expect(source).toMatch(/pub fn init\b/);
    expect(source).toContain("pure_logging::init(");
    expect(source).toMatch(
      /#\[tauri::command\]\s*pub fn log_message\(level: String, message: String\)/,
    );
    expect(source).toContain("pure_logging::log_message(");
  });
});

describe("app logging tests after the move (R2 AC-011 / TC-011)", () => {
  it("should drop the launch_log_name tests and keep the log_message and google helper tests if the crate owns the log file name", () => {
    const tests = readRepoFile("src-tauri/tests/logging.rs");

    expect(tests).not.toMatch(/launch_log_name/);
    expect(tests).toMatch(
      /fn log_message_routes_error_warn_debug_and_anything_else_to_the_matching_macro\(/,
    );
    expect(tests).toMatch(/fn format_google_connect_ok_builds_/);
    expect(tests).toMatch(/fn google_error_level_maps_/);
    expect(tests).toMatch(/fn is_neutral_outcome_/);
  });
});

describe("logging docs (R2 AC-013 / TC-016)", () => {
  it("should name the pure-logging crate in CLAUDE.md if the crate owns logging setup", () => {
    expect(readRepoFile("CLAUDE.md")).toMatch(/pure-logging/);
  });
});
