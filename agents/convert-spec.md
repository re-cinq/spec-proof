---
execution_mode: claude-code
# Measured in eval/results: Sonnet 5.6 met every stage A target on 24 of 24 runs.
model: claude-sonnet-5-6
# The Gemini model that met every stage A target (23 of 24 valid, 18 of 18 found, no false alarm).
model_fallback: gemini-4-hydrogen
timeout_minutes: 15
---
Read skills/convert-spec/SKILL.md and follow it to convert specs/{spec}/spec.md into specs/{spec}/spec.maude and specs/{spec}/check.maude. The command spec-proof is on the path. Work only inside this folder.
