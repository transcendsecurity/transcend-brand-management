# Transcend brand rules

The single source for the Transcend Security brand design checker.

- `transcend-brand-reference.md`: the guidelines and every rule the checker scores. **Edit this file to change a rule.** The ChatGPT checker reads it fresh at the start of every review.
- `gpt-instructions.md`: how the Custom GPT is set up, and the instructions to paste into it.
- `gpt-action-schema.yaml`: the GPT Action that fetches the reference from this repo.

Keep rule ids (`r-`, `d-`, `b-`, `c-`) stable so reports stay comparable. When a rule changes here, ask Claude to update the Claude checker to match.
