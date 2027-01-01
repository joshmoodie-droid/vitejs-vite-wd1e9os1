// Browse hydraulic parts by picture. The chosen category is held by the caller
// so it survives a detour to the sign-in screen or the enquiry form.

import { useEffect } from "react";
import { ArrowLeft, MessageCircleQuestion, Wrench } from "lucide-react";
import { PART_GROUPS, findPartCategory, type PartCategory } from "../lib/parts";

// White panel behind every photo, so cut-outs and white-background shots match.
function Photos({ category, className }: { category: PartCategory; className: string }) {
  return (
    <div className={`bg-white rounded-lg flex gap-1 p-2 ${className}`}>
      {category.photos.map((name) => (
        <img
          key={name} src={`/parts/${name}.webp`} alt="" loading="lazy"
          className="flex-1 min-w-0 h-full object-contain"
        />
      ))}
    </div>
  );
}

export function PartsCatalogue({
  categoryId, onSelect, onAsk, onQuote,
}: {
  categoryId: string | null;
  onSelect: (id: string | null) => void;
  /** Open Ask a supplier with this as the enquiry title. */
  onAsk: (subject: string) => void;
  onQuote: () => void;
}) {
  const category = findPartCategory(categoryId);

  useEffect(() => { window.scrollTo(0, 0); }, [categoryId]);

  if (category) {
    return (
      <div>
        <button type="button" onClick={() => onSelect(null)} className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-white mb-4">
          <ArrowLeft className="w-3.5 h-3.5" /> All parts
        </button>
        <h1 className="text-2xl font-extrabold text-white mb-4">{category.name}</h1>
        <Photos category={category} className="h-52 sm:h-64 mb-5" />

        <h2 className="text-white font-bold mb-2">Types</h2>
        <ul className="bg-neutral-900 border border-neutral-800 rounded-xl divide-y divide-neutral-800 mb-5">
          {category.types.map((t) => (
            <li key={t} className="px-4 py-3 text-sm text-neutral-300">{t}</li>
          ))}
        </ul>

        <p className="text-neutral-400 text-sm mb-3">
          {category.quote
            ? "Made up to your length and fittings. Get prices from suppliers."
            : "Send a supplier the thread, size or a photo and they'll tell you what you need."}
        </p>
        <button
          type="button"
          onClick={() => (category.quote ? onQuote() : onAsk(`Parts: ${category.name}`))}
          className="w-full flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-black font-bold py-3 rounded-lg transition-colors"
        >
          {category.quote
            ? <><Wrench className="w-4 h-4" /> Get a hose assembly quote</>
            : <><MessageCircleQuestion className="w-4 h-4" /> Ask a supplier</>}
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold text-white mb-1">Hydraulic parts</h1>
      <p className="text-neutral-500 text-sm mb-6">Find your part by picture, then ask a supplier about it.</p>

      {PART_GROUPS.map((group) => (
        <section key={group.name} className="mb-6">
          <h2 className="text-white font-bold mb-3">{group.name}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {group.categories.map((c) => (
              <button
                key={c.id} type="button" onClick={() => onSelect(c.id)}
                className="flex flex-col bg-neutral-900 border border-neutral-800 hover:border-orange-500 rounded-xl p-2 text-center transition-colors"
              >
                <Photos category={c} className="h-24" />
                <span className="text-white text-sm font-semibold mt-2 mb-1">{c.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      <button
        type="button" onClick={() => onAsk("Help identifying a part")}
        className="w-full border border-neutral-700 hover:border-orange-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Not sure what you have? Ask a supplier
      </button>
    </div>
  );
}
