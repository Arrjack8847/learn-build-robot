# I1 — Wix-only PDF source baseline

Starting checkpoint: b219bba28fe45ef4442ad4642b9ce32f9a1e62c2

The active main tree excludes 590 public PDF copies, each matched by path to an existing Wix URL, and eight legacy curriculum-source PDFs. All historical blobs remain reachable through the parent commit; no force push or history rewrite. No PDF body was retrieved or validated.

Use a fresh shallow checkout of main to avoid historical PDF blobs. An existing full clone retains history and its disk usage. Do not run legacy PDF-generating or private PDF packaging workflows for this Wix-only review.

The M1 CI workflow checks zero tracked PDFs, focused tests, locked npm installation, Wix URL policy, full TypeScript, and a PDF-free React compilation. This is a source/build gate, not Wix deployment or production authorization.

The eight historical source PDFs have no one-to-one mapping in the four public registries:
- curriculum-source/Level 5/Advanced Navigation & Control/Tracking car/Tracking car.pdf
- curriculum-source/Level 5/BSR_Robotics_Level_5_Exam.pdf
- curriculum-source/Level 5/Complex Mechanisms & Coordinated Motion/Music box/Music box.pdf
- curriculum-source/Level 5/Copyright Statement.pdf
- curriculum-source/Level 6/BSR_Robotics_Level_6_Exam.pdf
- curriculum-source/Level 6/Biomimicry & Stimulus Response/Matador/Matador.pdf
- curriculum-source/Level 6/Complex Mechanisms & Coordinated Motion/Dancing Robot/03.Dancing Robot.pdf
- curriculum-source/Level 6/Copyright Notice.pdf

Old binary-dependent tooling and historical tests may require retirement or adaptation. Do not recreate or fetch PDFs to satisfy them.
