import { useEffect, useRef, useState } from "react";

const steps = [
  {
    label: "Imaginez",
    icon: "💡",
    title: "Tout part d’une conversation",
    content: (
      <ul aria-label="Extrait de la conversation" className="space-y-2 text-sm leading-5">
        <li className="ml-auto w-fit max-w-[92%] rounded-md rounded-br-sm bg-forest px-3 py-2 text-white">
          <span className="sr-only">Vous : </span>Je passe mes soirées à préparer mes devis.
        </li>
        <li className="w-fit max-w-[92%] rounded-md rounded-bl-sm bg-sage-100 px-3 py-2 text-forest">
          <span className="sr-only">BienDecider : </span>Quelles informations ressaisissez-vous à chaque devis ?
        </li>
        <li className="ml-auto w-fit max-w-[92%] rounded-md rounded-br-sm bg-forest px-3 py-2 text-white">
          <span className="sr-only">Vous : </span>Les coordonnées, les travaux et les tarifs.
        </li>
      </ul>
    ),
  },
  {
    label: "Construisez",
    icon: "✨",
    title: "Votre projet se dessine",
    content: (
      <div className="rounded-md border border-line bg-surface p-3">
        <p className="font-semibold text-forest">Préparer les devis plus vite</p>
        <dl className="mt-2 grid gap-2 text-sm leading-5 text-ink-2">
          <div className="border-t border-line pt-2">
            <dt className="font-semibold text-ink">Ce qui vous freine</dt>
            <dd>Ressaisir les mêmes informations pour chaque devis.</dd>
          </div>
          <div className="border-t border-line pt-2">
            <dt className="font-semibold text-ink">Une première piste</dt>
            <dd>Préparer un modèle de devis réutilisable.</dd>
          </div>
        </dl>
      </div>
    ),
  },
  {
    label: "Concrétisez",
    icon: "🚀",
    title: "Un expert peut vous aider",
    content: (
      <>
        <p className="text-sm leading-5 text-ink-2">
          Gardez votre fiche privée ou partagez-la. Si un développeur se manifeste, vous décidez d’échanger ou non.
        </p>
        <div className="mt-3 rounded-sm bg-sage-100 px-3 py-2 text-sm leading-5 text-ink-2">
          <p className="font-semibold text-forest">Concrètement, pour vos devis</p>
          <p>Le développeur peut affiner la piste avec vous et utiliser l’IA pour créer plus vite un modèle de devis à tester.</p>
        </div>
      </>
    ),
  },
];

const stepDurationMs = 8_000;

export function HomeDemo() {
  const demo = useRef<HTMLElement>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!demo.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.intersectionRatio >= 0.5);
    }, { threshold: 0.5 });
    observer.observe(demo.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible || hovered) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      if (!motion.matches) {
        timer = window.setTimeout(() => setActiveStep((step) => (step + 1) % steps.length), stepDurationMs);
      }
    }
    schedule();
    motion.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", schedule);
    };
  }, [activeStep, hovered, playing, visible]);

  return (
    <section
      aria-labelledby="home-demo-title"
      className="rounded-lg border border-sage-200 bg-surface p-4 shadow-3 ring-8 ring-sage-100 sm:p-6 min-[901px]:mt-6"
      onFocus={(event) => {
        if (event.target.matches(":focus-visible") && !event.currentTarget.contains(event.relatedTarget)) {
          setPlaying(false);
        }
      }}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      ref={demo}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber">Exemple fictif</span>
        <button
          aria-label={playing ? "Pause de la démonstration" : "Reprendre la démonstration"}
          className="min-h-11 rounded-full border border-line-2 px-3 text-sm font-semibold text-forest hover:bg-forest-50 motion-reduce:hidden"
          onClick={() => setPlaying((current) => !current)}
          type="button"
        >
          {playing ? "Pause" : "Reprendre"}
        </button>
      </div>
      <h2 className="mt-2 font-serif text-2xl text-balance text-forest sm:text-3xl" id="home-demo-title">Voyez votre idée prendre forme</h2>
      <div aria-label="Étapes de l’exemple" className="mt-4 grid grid-cols-3 gap-1 rounded-md bg-paper p-1 sm:gap-2" role="group">
        {steps.map(({ label, icon }, index) => (
          <button
            aria-controls="home-demo-scene"
            aria-pressed={index === activeStep}
            className="min-h-11 rounded-sm px-1 text-xs font-semibold text-forest decoration-2 underline-offset-4 hover:bg-forest-50 aria-pressed:bg-forest aria-pressed:text-white aria-pressed:underline sm:text-sm"
            key={label}
            onClick={() => {
              setPlaying(false);
              setActiveStep(index);
            }}
            type="button"
          >
            <span aria-hidden="true" className="block"><span className="inline-block text-base leading-5">{icon}</span></span>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid rounded-md border border-line bg-surface-2 p-3 sm:p-5" id="home-demo-scene">
        {steps.map(({ title, content }, index) => (
          <div
            className={`min-w-0 [grid-area:1/1] ${index === activeStep ? "motion-safe:animate-[web-enter_.28s_ease-out_both]" : "invisible"}`}
            key={title}
          >
            <h3 className="mb-3 font-serif text-xl text-ink">{title}</h3>
            {content}
          </div>
        ))}
      </div>
    </section>
  );
}
