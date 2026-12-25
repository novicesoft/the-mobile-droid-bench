// Flat C interface between the voidbot DROID engine and JavaScript.
// SPDX-License-Identifier: AGPL-3.0-or-later
#include "src/engine.hpp"
#include "src/loader.hpp"

#include <emscripten/emscripten.h>

#include <memory>
#include <string>
#include <vector>

namespace {

constexpr float kTickRateHz = 6000.0f;

std::unique_ptr<droid::Engine> engine;
std::string report;
std::vector<std::string> probes;
std::vector<float> samples;

std::string quoted(const std::string& s) {
    static const char* hex = "0123456789abcdef";
    std::string out = "\"";
    for (unsigned char c : s) {
        if (c == '"' || c == '\\') {
            out += '\\';
            out += static_cast<char>(c);
        } else if (c < 0x20 || c >= 0x7f) {
            out += "\\u00";
            out += hex[c >> 4];
            out += hex[c & 15];
        } else {
            out += static_cast<char>(c);
        }
    }
    return out + "\"";
}

}  // namespace

extern "C" {

// Loads a patch into a fresh engine and returns a JSON report.
EMSCRIPTEN_KEEPALIVE const char* droid_load(const char* patch, unsigned seed) {
    const std::string text = patch;
    engine = std::make_unique<droid::Engine>(droid::MasterType::Master16, kTickRateHz, seed);
    probes.clear();
    const droid::LoadResult result = engine->load(text);
    report = "{\"ok\":";
    report += result.ok ? "true" : "false";
    report += ",\"ramUsed\":" + std::to_string(result.ramUsed);
    report += ",\"size\":" + std::to_string(droid::deployedPatchSize(text));
    report += ",\"errors\":[";
    for (size_t i = 0; i < result.errors.size(); i++) {
        if (i) report += ',';
        report += "{\"line\":" + std::to_string(result.errors[i].line) +
                  ",\"message\":" + quoted(result.errors[i].message) + "}";
    }
    report += "],\"warnings\":[";
    for (size_t i = 0; i < result.warnings.size(); i++) {
        if (i) report += ',';
        report += quoted(result.warnings[i]);
    }
    report += "]}";
    return report.c_str();
}

EMSCRIPTEN_KEEPALIVE float droid_tick_rate() { return kTickRateHz; }

EMSCRIPTEN_KEEPALIVE int droid_set(const char* name, float value) {
    return engine && engine->setValue(name, value) ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE void droid_patch_input(int n, int patched) {
    if (engine) engine->setInputPatched(n, patched != 0);
}

EMSCRIPTEN_KEEPALIVE float droid_get(const char* name) {
    return engine ? engine->getValue(name) : 0.0f;
}

// Adds a signal that droid_run records. Returns its index, or -1 if unknown.
EMSCRIPTEN_KEEPALIVE int droid_probe(const char* name) {
    if (!engine || !engine->hasSignal(name)) return -1;
    probes.emplace_back(name);
    return static_cast<int>(probes.size()) - 1;
}

EMSCRIPTEN_KEEPALIVE void droid_clear_probes() { probes.clear(); }

// Runs `ticks` engine cycles and records all probes after every `every` cycles.
// The result holds floor(ticks / every) frames with one float per probe.
EMSCRIPTEN_KEEPALIVE const float* droid_run(int ticks, int every) {
    samples.clear();
    if (!engine || !engine->loaded()) return samples.data();
    for (int i = 1; i <= ticks; i++) {
        engine->tick();
        if (every > 0 && i % every == 0)
            for (const auto& name : probes) samples.push_back(engine->getValue(name));
    }
    return samples.data();
}

}
