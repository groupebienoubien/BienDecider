import type { ProjectBrief } from "@/lib/publication/brief";

const statuses = {
  confirmed: "Confirmé",
  inferred: "Déduit de vos propos",
  to_confirm: "À confirmer",
  unknown: "À préciser",
} as const;

function Fields({ fields }: { fields: ProjectBrief["fields"] }) {
  return (
    <dl className="mt-5 grid gap-4">
      {fields.filter(({ items }) => items.length > 0).map((field) => (
        <div className="border-t border-line pt-3" key={field.key}>
          <dt className="font-semibold">{field.label}</dt>
          {field.toClarify && <p className="mt-1 text-sm text-amber">À préciser avec le développeur</p>}
          <dd className="mt-2">
            <ul className="grid gap-2">
              {field.items.map((item, index) => (
                <li className="flex flex-wrap items-baseline gap-2" key={`${field.key}-${index}`}>
                  <span className="whitespace-pre-wrap break-words">{item.value}</span>
                  {item.status !== "confirmed" && (
                    <span className="rounded-full bg-paper px-2 py-0.5 text-xs text-ink-2">{statuses[item.status]}</span>
                  )}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function BriefView({ brief }: { brief: ProjectBrief }) {
  return (
    <article aria-label="Aperçu de la fiche partagée" className="rounded-lg border border-line-2 bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-2">
        {brief.sector && <span className="web-tag neutral">{brief.sector}</span>}
        <span className="web-tag ok">Prêt à partager</span>
      </div>
      <h2 className="mt-3 font-serif text-2xl text-forest">{brief.title}</h2>
      <p className="mt-2 text-sm text-ink-2">Formulations du porteur, reprises telles quelles.</p>
      {brief.approach && <p className="mt-3"><b>Piste retenue :</b> {brief.approach}</p>}
      <Fields fields={brief.fields} />
      {brief.blocks.map((block, index) => (
        <section aria-label={block.title} className="mt-6 border-t border-line pt-4" key={`${block.title}-${index}`}>
          <h3 className="font-serif text-lg font-semibold">{block.title}</h3>
          <Fields fields={block.fields} />
        </section>
      ))}
    </article>
  );
}
