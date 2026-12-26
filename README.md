# Explore Cambo

**Discover Cambodia. Plan with confidence. Share the journey.**

Explore Cambo is a bilingual (Khmer/English) travel platform for discovering destinations across Cambodia, exploring places on a map, building editable itineraries, tracking trip budgets, and sharing travel experiences.

> **Project status:** Planning / documentation baseline. This repository documentation does not mean the application has been implemented.

## Product direction

- **Web first:** responsive discovery and trip-planning experience.
- **API-led:** a versioned REST API shared by the future web and mobile clients.
- **Mobile later:** Expo / React Native after the API and core workflows stabilize.
- **Trust first:** source and verification metadata for factual destination information.
- **Bilingual by design:** Khmer and English are first-class languages.
- **UX quality:** premium Cambodian visual identity with clear first-time-user journeys, mobile-first behavior, complete interaction states, and usability validation. See [the mandatory design and UX standard](docs/DESIGN.md).

## Proposed technology

| Area           | Planned technology                                                     |
| -------------- | ---------------------------------------------------------------------- |
| Web            | Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide |
| Motion         | GSAP for selective editorial motion; CSS for simple transitions        |
| API            | Node.js, Express, TypeScript, Zod                                      |
| Data           | MySQL via AMPPS locally; Prisma ORM after compatibility verification   |
| Client data    | TanStack Query                                                         |
| Localization   | i18next                                                                |
| Maps           | MapLibre with a licensed tile/style provider                           |
| Mobile (later) | React Native, Expo, TypeScript, NativeWind, Reanimated                 |
| Workspace      | pnpm + Turborepo when the shared packages justify a monorepo           |

See [the master blueprint](Explore-Cambo-Blueprint.md) and [project structure](docs/PROJECT.md).

## Repository map

```text
explore-cambo/
├── AGENTS.md
├── README.md
├── Explore-Cambo-Blueprint.md
├── .agents/
│   └── skills/
│       ├── frontend-design/SKILL.md
│       ├── motion-design/SKILL.md
│       ├── backend-api/SKILL.md
│       ├── mobile-development/SKILL.md
│       └── testing/SKILL.md
└── docs/
    ├── PROJECT.md
    ├── ARCHITECTURE.md
    ├── DATABASE.md
    ├── API.md
    ├── DESIGN.md
    ├── CONTENT_GUIDE.md
    ├── SECURITY.md
    ├── TESTING.md
    ├── DEPLOYMENT.md
    ├── DECISIONS.md
    ├── PROGRESS.md
    └── TODO.md
```

## Getting started

This is a documentation-first baseline. Before installing dependencies:

1. Read `AGENTS.md`.
2. Review `Explore-Cambo-Blueprint.md`.
3. Confirm the versions of Node.js, pnpm, MySQL, Next.js, Express, and Prisma to use.
4. Complete Phase 0 / Phase 1 in `docs/TODO.md`.
5. Create the workspace and apps only after the architecture decisions are accepted.

### Local database target

- Host: `127.0.0.1`
- Port: `3306`
- Database: `explore_cambo`
- Local user: use a dedicated local development account where possible.
- Store credentials only in ignored `.env` files.
- `.env.example` must contain placeholders, never real credentials.

## Documentation index

- [Master blueprint](Explore-Cambo-Blueprint.md)
- [Project scope and requirements](docs/PROJECT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE.md)
- [API contract](docs/API.md)
- [Design system](docs/DESIGN.md)
- [Content and research standards](docs/CONTENT_GUIDE.md)
- [Security and privacy](docs/SECURITY.md)
- [Testing strategy](docs/TESTING.md)
- [Deployment plan](docs/DEPLOYMENT.md)
- [Architecture decisions](docs/DECISIONS.md)
- [Roadmap and task tracking](docs/TODO.md)

## Important data note

Cambodia's administrative structure and codes can change. Do not hardcode counts or treat an old list as permanently authoritative. Use the latest approved official geographical dataset, retain its publication/version metadata, and validate the hierarchy before importing it. See the 2025 [Cambodia Geographical List](https://data.mef.gov.kh/datasets/pd_68e370856a965e00074a5e7b) and [2025 geographical area codes Prakas](https://data.mef.gov.kh/datasets/pd_69d4f3d075bdc100087f426d).

## License

No open-source license has been selected. Do not assume the project is open source until a license is added.
