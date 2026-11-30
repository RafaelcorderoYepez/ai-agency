// English templates for the 5 consultant documents. Same structure as documentos.ts (Spanish).
// The context arrives already localized (config_en, translated selections and price lines).
import { inversionMarkdown, normasCumplimiento, slaMarkdown } from "../propuestas/comun";
import { bloqueSuscripcion, datosBase, e, itemsInversion, notasAsistente, lista as listaEs, type ContextoDocumento } from "./documentos";
import type { ColumnaDocumento } from "./tipos";

const o = (v: string | undefined | null, defecto = "To be defined") => e(v) || defecto;
const lista = (items: string[] | undefined, vacio = "_None selected._") => listaEs(items, vacio);
const TONO: Record<string, string> = { Tradicional: "Traditional", Moderno: "Modern", Cálido: "Warm" };
const citar = (notas: string) => notas.trim().split("\n").map((l) => `> ${e(l)}`).join("\n");

function proposal(c: ContextoDocumento): string {
  const susc = bloqueSuscripcion(c, "en");
  const { r, empresa: emp, moneda, f, web, auto } = datosBase(c);
  const empresa = r.negocio.nombre_negocio ? emp : "your company";
  const p = r.presencia;
  const procesos = r.procesos_operativos ?? [];
  const situacion = [
    `- ${empresa}${c.nicho ? `, in the ${e(c.nicho)} sector,` : ""} wants to ${web && auto ? "strengthen its online presence and streamline its operations" : web ? "build an online presence that turns searches into clients" : "streamline and automate its operations"}${r.negocio.publico_objetivo.length ? `, focused on ${r.negocio.publico_objetivo.map(e).join(", ")}` : ""}.`,
    ...(web && p && !p.tiene_dominio ? ["- It has no domain of its own: its online identity and email depend on third parties, which reduces trust."] : []),
    ...(web && f?.addons_web?.some((a) => /book|reserv|appoint/i.test(a)) ? ["- Appointments currently depend on calls or messages, losing demand outside business hours."] : []),
    ...(auto && procesos.length ? [`- ${procesos.length} administrative process${procesos.length === 1 ? " is" : "es are"} done manually today, with a risk of errors and team overload.`] : []),
  ];
  const alcance: string[] = [];
  if (web) {
    alcance.push(
      "### 3.1 Website",
      "Professional, responsive website with local SEO, a contact form with data consent, a WhatsApp button and conversion analytics.",
      ...(r.especialidades?.length ? [`**${o(c.config.paso_4_especialidades.titulo_paso)}:**`, lista(r.especialidades)] : []),
      ...(f?.addons_web?.length ? ["**Features:**", lista(f.addons_web)] : []),
      ...(f?.modulos_ia?.length ? ["**Artificial intelligence:**", lista(f.modulos_ia)] : []),
      ...(f?.pasarelas_pago?.length ? ["**Payment methods:**", lista(f.pasarelas_pago)] : []),
    );
  }
  if (auto) alcance.push(`### ${web ? "3.2" : "3.1"} Operational automation`, "Automated workflows with team alerts and a log of every run.", lista(procesos, "- Process to be defined during the initial discovery."));

  return [
    "## 1. Executive summary",
    `We propose a program for ${empresa} to ${web && auto ? "win more clients online and free up administrative hours" : web ? "win more clients online with a professional, measurable digital experience" : "free up administrative hours and reduce operational errors"} in ${web && auto ? "about 4 to 6 weeks" : "about 4 to 5 weeks"}, with measurable results from launch.`,
    "## 2. Current situation",
    situacion.join("\n"),
    "## 3. Scope",
    alcance.join("\n\n"),
    "\\pagebreak",
    "## 4. Investment",
    inversionMarkdown(itemsInversion(c, "en"), moneda, c.detalle.descuento_pct, "en"),
    `> Net amounts in ${moneda}; tax is added according to current legislation. Prices are valid for the term of this proposal.`,
    ...(susc ? [susc] : []),
    "## 5. Payment terms",
    `- ${o(c.condiciones)}${susc ? "\n- The HablaHora monthly fee is not part of the implementation payment milestones: it is billed monthly in advance and starts when the assistant goes live." : ""}\n- Electronic invoicing according to local regulations.`,
    "## 6. Regulatory compliance and accessibility",
    normasCumplimiento(moneda, "en").map((n) => `- **${n.norma}:** ${n.detalle}`).join("\n"),
    "## 7. Work plan",
    [
      "| Sprint | Deliverables | Duration |",
      "|---|---|---|",
      `| Sprint 1 | Discovery, ${web ? "content architecture, visual design" : "current process map"} and infrastructure setup | 1-2 weeks |`,
      `| Sprint 2 | ${[web && "Website and features build", auto && "automation setup"].filter(Boolean).join(" and ") || "Build of the agreed components"}, integrations | 2 weeks |`,
      "| Sprint 3 | Quality and accessibility testing, team training and go-live | 1-2 weeks |",
    ].join("\n"),
    "## 8. Service level agreement (SLA)",
    slaMarkdown("en"),
    "## 9. Assumptions and exclusions",
    [
      `- ${empresa} provides content, images and access (domain, social media, tools) during Sprint 1.`,
      "- Advertising spend, photo or video production, and third-party licenses or fees are not included.",
      "- Scope changes after design approval are handled as a priced addendum.",
    ].join("\n"),
    "## 10. Next steps",
    "> 1. Review this proposal and answer any questions in a 30-minute call.\n> 2. Sign the proposal and pay the first milestone.\n> 3. Sprint 1 kickoff meeting.",
  ].join("\n\n") + "\n";
}

function prd(c: ContextoDocumento): string {
  const { r, empresa, f, web, auto } = datosBase(c);
  const p = r.presencia;
  let n = 0;
  const rf = (t: string) => `| FR-${String(++n).padStart(2, "0")} | ${t} |`;
  const reqs: string[] = [];
  if (web) {
    reqs.push(
      rf("Responsive site with home, services, about us and contact pages."),
      rf("Contact form that notifies the sales team and records the lead."),
      ...(r.especialidades ?? []).map((s) => rf(`Dedicated section or page for: ${e(s)}.`)),
      ...(f?.addons_web ?? []).map((a) => rf(`Add-on: ${e(a)}.`)),
      ...(f?.modulos_ia ?? []).map((m) => rf(`AI module: ${e(m)}.`)),
      ...(f?.pasarelas_pago?.length ? [rf(`Online payments with: ${f.pasarelas_pago.map(e).join(", ")}.`)] : []),
    );
  }
  if (auto) {
    reqs.push(...(r.procesos_operativos ?? []).map((x) => rf(`Automate: ${e(x)}.`)));
    reqs.push(rf("Log every automated run and alert the team when a workflow fails."));
  }

  const asis = notasAsistente(c, "en");
  if (asis) reqs.push(rf(`${asis.resumen} Chat bookings connected to the business services and schedules.`));

  return `# PRD: ${empresa}

> Product requirements document generated from the client's diagnostic.

## 1. Business context

| Field | Value |
|---|---|
| Business | ${empresa} |
| Legal name | ${o(r.negocio.razon_social)} |
| Address | ${o(r.negocio.direccion)} |
| Business hours | ${o(r.negocio.horario)} |
| Sector | ${o(c.nicho)} |
| Contact | ${o(c.cliente.nombre)} · ${o(c.cliente.email)} · ${o(c.cliente.telefono)} |

## 2. Goals

${[web && "- Win more qualified clients through a professional, conversion-oriented website.", auto && "- Reduce manual work hours and errors in critical operational processes."].filter(Boolean).join("\n")}
- Measure results with clear indicators from the first month.

## 3. Users and target audience

${lista(r.negocio.publico_objetivo, "- To be defined during discovery.")}

## 4. Functional scope

| ID | Requirement |
|---|---|
${reqs.join("\n") || "| FR-01 | To be defined |"}

## 5. Non-functional requirements

- **Performance:** LCP < 2.5 s on mobile (Core Web Vitals in the green).
- **Accessibility:** WCAG 2.1 level AA.
- **Security and privacy:** HTTPS, explicit consent on forms, data processed according to: ${e(c.config.branding.aviso_legal_pie)}
- **Availability:** 99.5% monthly.${web && p ? `\n- **Domain:** ${p.tiene_dominio ? `use the existing domain ${o(p.dominio)}` : "register a new domain"}.` : ""}

## 6. Success metrics

- Monthly leads or contacts from the site and form conversion rate.
- Manual hours saved per automated process.
- Time to first response to a new client.

## 7. Assumptions and open items

- The client provides base copy, logo and access to their tools in Sprint 1.${asis ? `\n- Assistant onboarding requirements: ${asis.tareas.slice(1).map((t) => t.replace(/^- \[ \] /, "")).join(" ")}` : ""}${c.notas.trim() ? `\n\n**Consultant notes:**\n\n${citar(c.notas)}` : ""}
`;
}

function trd(c: ContextoDocumento): string {
  const { r, empresa, f, ley, web, auto } = datosBase(c);
  const integraciones: string[] = [];
  if (web) {
    integraciones.push("| Web form → n8n webhook | Lead capture and team notification | HTTPS webhook (JSON) |");
    (f?.pasarelas_pago ?? []).forEach((pp) => integraciones.push(`| ${e(pp)} | Online payments | Official API / SDK + confirmation webhook |`));
    (f?.modulos_ia ?? []).forEach((m) => integraciones.push(`| ${e(m)} | AI module | LLM via API + n8n |`));
    if ([...(f?.modulos_ia ?? []), ...(f?.addons_web ?? [])].some((m) => /whatsapp/i.test(m))) {
      integraciones.push("| WhatsApp Business Platform | Client messaging | Meta Cloud API (approved templates) |");
    }
  }
  if (auto) (r.procesos_operativos ?? []).forEach((x) => integraciones.push(`| ${e(x)} | Operational automation | n8n workflow + source system API |`));

  return `# TRD: ${empresa}

> Technical requirements document. Proposed architecture for the approved scope.

## 1. High-level architecture

\`\`\`
${web ? "[Visitor] → [Website (HTML + Tailwind, CDN)] → [n8n webhook]" : "[Client systems]  → [n8n webhook / cron]"}
                                              ↓
                       [n8n: workflow orchestration] → [Database (Supabase/Postgres)]
                                              ↓
                       [Notifications: email / WhatsApp]${auto ? "  ·  [Third-party APIs]" : ""}
\`\`\`

## 2. Components

| Component | Technology | Responsibility |
|---|---|---|
${web ? "| Frontend | HTML5 + Tailwind CSS, static hosting with CDN | Public site, forms, SEO |\n" : ""}| Orchestration | n8n (self-hosted or cloud) | Workflows, retries, alerts |
| Data | Supabase (Postgres) with RLS | Leads, process logs, audit trail |
| Notifications | Transactional email + WhatsApp | Alerts to the team and end clients |

## 3. Integrations

| System | Purpose | Mechanism |
|---|---|---|
${integraciones.join("\n") || "| To be defined | | |"}

## 4. Data and security

- Legal framework: ${ley ? `${ley}.` : "local data protection regulations."} Explicit consent and stated purpose on every form.
- Personal data encrypted in transit (TLS 1.2+) and at rest; least-privilege access.
- API keys only in server environment variables; never in the browser or the repository.
- Retention: leads are kept while the business relationship exists and deleted at the data subject's request.

## 5. Environments and deployment

| Environment | Use |
|---|---|
| Development | Internal build and testing |
| Staging | Client validation (Sprints 2-3) |
| Production | Go-live after Sprint 3 approval |
${web && r.presencia ? `\n**Domain:** ${r.presencia.tiene_dominio ? `${o(r.presencia.dominio)} (existing: DNS, SSL and SPF/DKIM records will be configured)` : "to be registered"}${r.presencia.correo_corporativo ? ` · **Business email:** ${e(r.presencia.correo_corporativo)}` : ""}\n` : ""}
## 6. Observability

- n8n execution log with email alerts when a workflow fails.
- Web analytics respecting cookie consent.
`;
}

const TIPOGRAFIA: Record<string, string> = {
  Tradicional: "Classic serif for headings (e.g. Fraunces or Playfair Display) + legible sans for body text (e.g. Source Sans 3).",
  Moderno: "Geometric sans (e.g. Manrope or Inter) for headings and body, with contrasting weights.",
  Cálido: "Humanist sans (e.g. Nunito Sans) with rounded corners and soft serif headlines.",
};

function uxui(c: ContextoDocumento): string {
  const { r, empresa, f, web } = datosBase(c);
  const p = r.presencia;
  const tono = p?.tono_marca || "Moderno";
  const paginas = [
    "Home (value proposition + primary call to action)",
    ...(r.especialidades ?? []).map((s) => e(s)),
    "About us / team",
    ...(f?.addons_web ?? []).filter((a) => /book|reserv|quot|agend|cotiz/i.test(a)).map((a) => e(a)),
    "Contact (form + map + hours)",
  ];

  return `# UX/UI Specs: ${empresa}

## 1. Visual identity

| Attribute | Definition |
|---|---|
| Brand tone | ${TONO[tono] ?? e(tono)} |
| Palette provided by the client | ${o(p?.paleta_colores, "To be defined with the client")} |
| Suggested typography | ${TIPOGRAFIA[tono] ?? TIPOGRAFIA.Moderno} |

The final palette is validated for a minimum contrast of 4.5:1 for normal text and 3:1 for large text and UI components.

## 2. Site structure
${web ? `\n${paginas.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n` : "\n_The client did not request a website: this applies only to the emails and messages of the automations._\n"}
## 3. Key components

- Sticky header with logo, navigation and a visible contact button.
- Hero with a benefit-driven headline, subtitle and a single call to action.
- Service cards with icon, benefit and link.
- Social proof: reviews, client logos or case studies.
- Short form (name, company, WhatsApp) with a privacy notice.
- Footer with legal details, hours and social links.

## 4. Accessibility (WCAG 2.1 AA)

- [ ] AA color contrast for all text and functional icons.
- [ ] Full keyboard navigation with visible focus.
- [ ] Alternative text on informative images.
- [ ] Forms with associated labels and errors described in text.
- [ ] Correct heading hierarchy (a single H1 per page).
- [ ] Content readable at 200% zoom without horizontal scrolling.
- [ ] Respect for \`prefers-reduced-motion\`.

## 5. Responsive

Mobile-first design with breakpoints at 640, 768, 1024 and 1280 px. Touch targets are at least 44 × 44 px.
`;
}

function devNotes(c: ContextoDocumento): string {
  const { r, empresa, f, web, auto } = datosBase(c);
  const tareas: string[] = [];
  if (web) {
    tareas.push("- [ ] Build the site (HTML + Tailwind) following UX_UI_Specs.md.");
    tareas.push("- [ ] Connect the form to the n8n webhook (`{nombre, empresa, whatsapp, origen}`).");
    (f?.addons_web ?? []).forEach((a) => tareas.push(`- [ ] Add-on: ${e(a)}.`));
    (f?.modulos_ia ?? []).forEach((m) => tareas.push(`- [ ] AI module: ${e(m)} (versioned prompt, usage limits and cost logging).`));
    (f?.pasarelas_pago ?? []).forEach((pp) => tareas.push(`- [ ] Integrate ${e(pp)} in sandbox mode, then production; validate the payment confirmation webhook.`));
  }
  const asis = notasAsistente(c, "en");
  if (asis) tareas.push(...asis.tareas);
  if (auto) (r.procesos_operativos ?? []).forEach((x) => tareas.push(`- [ ] n8n workflow: ${e(x)} (error handling + email alert).`));

  return `# Dev Notes: ${empresa}

## 1. Initial setup

- Private repository with \`main\` (production) and \`develop\` branches.
- Environment variables in \`.env\` (never in the repository): API keys, payment gateways and database credentials.
- Currency for amounts: \`${c.config.branding.moneda}\`. Format with \`Intl.NumberFormat\`.

## 2. Implementation tasks

${tareas.join("\n") || "- [ ] To be defined"}

## 3. Conventions

- All end-client-facing text uses a formal tone and the local language.
- n8n workflows follow the pattern: validate input → read → process → save → respond, with errors as \`{ ok: false, error }\`.
- Every integration is tested in sandbox first.

## 4. Pre-launch QA

- [ ] Lighthouse ≥ 90 in Performance, Accessibility and SEO (mobile).
- [ ] End-to-end tests of forms and payments.
- [ ] Review of legal texts and privacy notice.
- [ ] Exported backup of the n8n configuration.

## 5. Project contacts

- Client: ${o(c.cliente.nombre)} · ${o(c.cliente.email)} · ${o(c.cliente.telefono)}
${c.notas.trim() ? `\n## 6. Consultant notes\n\n${citar(c.notas)}\n` : ""}`;
}

export function documentosEn(c: ContextoDocumento): Record<ColumnaDocumento, string> {
  return { propuesta_md: proposal(c), prd_md: prd(c), trd_md: trd(c), ux_ui_md: uxui(c), dev_notes_md: devNotes(c) };
}
