# Drawing Lab v1.0 roadmap

Current: v0.4 code committed; browser test and deployment results not yet verified.

- v0.4: stabilize existing input, playback and foundation lessons; fix known performance and lock issues; verify lesson geometry.
- v0.5: perspective, randomized box exercises, 3D rotation, convergence feedback.
- v0.6: construction from observation: plants, insects, animals, objects, vehicles, human forms.
- v0.7: learning map, demonstration, tracing, partial completion, copying, independent practice, recall, progress and review.
- v0.8: optional photo analysis, local pose model and optional API integration; manual correction, no public secrets or uploaded photos without consent.
- v0.9: multitouch, rendering performance, layers, accessible tablet UI, PWA/offline and persistence.
- v1.0: integration tests, curriculum review, documentation, release.

## Development gates
Read actual repository and CI results before changes. Fix regressions first. Preserve nine device-verified v0.2 behaviors, continuous playback, existing gesture variants, and user drawings. Do not restore experimental rough sketch. Prefer small changes on a development branch, automated Chromium tests and review before merging. Never claim tests passed without results. Keep Android repository untouched. Report blockers, decisions and limitations. Use original teaching material inspired by foundational construction methods, not copied official Drawabox lessons. Ask user only for essential device-specific checks, paid services, secrets or destructive changes. No forced AI dependency. No release deadline implied.
