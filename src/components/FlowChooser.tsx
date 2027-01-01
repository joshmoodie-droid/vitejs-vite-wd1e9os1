// The "What do you need?" landing screen — quote, field service, parts or ask.
// Stateless. Every card is the same size (auto-rows-fr) and the copy is kept
// to a similar length, so a longer description can't make one card taller.
// On phones the icon sits beside the text so all four cards fit on one screen.
// Machines and hose audits live behind the sign-in (Machines tab). "Ask a
// supplier" is open to everyone on the home screen; tapping it while signed out
// goes straight to sign-in (App.tsx).

import { Droplet, Wrench, Truck, LayoutGrid, MessageCircleQuestion } from "lucide-react";

const card = "relative grid grid-cols-[40px_1fr] content-center gap-x-3 sm:block w-full h-full text-left bg-neutral-900 border border-neutral-800 hover:border-orange-500 rounded-xl p-3 sm:p-6 transition-colors group";
const iconBox = "row-span-2 self-center w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-orange-500/10 border border-orange-500/40 flex items-center justify-center sm:mb-4";
const icon = "w-5 h-5 sm:w-6 sm:h-6 text-orange-500";
const title = "text-white font-bold text-base sm:text-lg mb-0.5 sm:mb-1 group-hover:text-orange-500 transition-colors";
const text = "text-neutral-500 text-[13px] leading-snug sm:text-sm sm:leading-normal";

export function FlowChooser({ onChoose, customer, onSignIn, onMine }) {
  return (
    <div>
      <div className="text-center mb-4 sm:mb-8">
        <div className="text-orange-500 text-xs font-bold tracking-widest uppercase mb-2 sm:mb-3 flex items-center justify-center gap-2">
          <Droplet className="w-3.5 h-3.5" /> Hydraulic Hose Service
        </div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white mb-2">What do you need?</h1>
        <p className="text-neutral-400 text-sm sm:text-base max-w-lg mx-auto">Get a hose quote, book a technician, find a part or ask a supplier.</p>
      </div>

      <div className="grid grid-cols-1 auto-rows-fr gap-2.5 sm:gap-4">
        <button type="button" onClick={() => onChoose("quote")} className={card}>
          <div className={iconBox}><Wrench className={icon} /></div>
          <div className={title}>Get a Hose Quote</div>
          <p className={text}>Compare indicative prices from suppliers for your hose and fittings, with on-site installation if you need it.</p>
        </button>

        <button type="button" onClick={() => onChoose("booking")} className={card}>
          <div className={iconBox}><Truck className={icon} /></div>
          <div className={title}>Book a Field Service Job</div>
          <p className={text}>Not sure of the exact hose spec? A technician comes to you to assess and fix it on site, with indicative callout pricing.</p>
        </button>

        <button type="button" onClick={() => onChoose("parts")} className={card}>
          <span className="absolute top-2.5 right-2.5 bg-orange-500 text-black text-[11px] font-extrabold rounded-full px-2.5 py-0.5">New</span>
          <div className={iconBox}><LayoutGrid className={icon} /></div>
          <div className={title}>Parts catalogue</div>
          <p className={text}>Find adaptors, couplers, valves and seals by picture, then ask a supplier about the one you need.</p>
        </button>

        <button type="button" onClick={() => onChoose("enquiry")} className={card}>
          <div className={iconBox}><MessageCircleQuestion className={icon} /></div>
          <div className={title}>Ask a supplier</div>
          <p className={text}>Not sure what you need? Describe it, add photos, and a supplier will recommend a fix.</p>
        </button>
      </div>

      <div className="text-center mt-6 text-sm">
        {customer ? (
          <p className="text-neutral-500">
            Signed in as <span className="text-neutral-300">{customer.email}</span> ·{" "}
            <button onClick={onMine} className="text-orange-500 hover:text-orange-400 font-semibold">
              My requests
            </button>
          </p>
        ) : (
          <p className="text-neutral-500">
            Been here before?{" "}
            <button onClick={onSignIn} className="text-orange-500 hover:text-orange-400 font-semibold">
              Sign in
            </button>{" "}
            to track and accept your quotes.
          </p>
        )}
      </div>
    </div>
  );
}
