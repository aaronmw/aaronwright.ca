# Directional comparison fades — decision audit

After reveals retain enhanced average-colour tiles. Before reveals use detailed
grayscale tiles fading to full colour. Existing timing, rigid divider geometry,
reduced-motion behavior, and the shared snapshot canvas are retained.

Verification: 36 comparison and snapshot tests passed; TypeScript and
`git diff --check` passed. Unrelated worktree edits were preserved.

- **Cached grayscale destination, high confidence:** native saturation compositing
  prepares the Before screenshot once at display resolution. Fading its tiles
  over the colour destination avoids per-frame filters or a second animation
  owner. White space below shorter screenshots remains white.
- **Independent directional progress, high confidence:** a partially crossed
  square can contain both effects during a reversal. Each is clipped to its
  destination side; a single direction flag would discard one unfinished fade.
- **Existing timing, high confidence:** the requested change concerns treatment,
  so both directions retain the existing stagger and duration distribution.

Browser appearance and performance remain unverified. Review both projects,
especially slow dragging, quick reversals, endpoints, and closing mid-transition.
No browser/server work or publishing was performed.

**Pride gate:** I am proud of the bounded implementation and would stand behind
the code; production visual acceptance still requires the requested review.
**Verdict: ready with noted risks.**
