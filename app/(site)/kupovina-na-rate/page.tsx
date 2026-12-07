import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarClock, FileText, Handshake, MapPin, MessageCircle, Phone, Repeat, Wallet } from "lucide-react";
import { JsonLd } from "@/components/site/JsonLd";
import { PageHeader } from "@/components/site/PageHeader";
import { viberHref, whatsappHref } from "@/lib/contact";
import { phoneHref } from "@/lib/format";
import { breadcrumbJsonLd } from "@/lib/seo";
import { getSiteSettings } from "@/lib/vehicles/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Kupovina na rate",
  description:
    "Kupnja automobila na rate u Auto Centru DEA: rok otplate do 120 mjeseci, bez pologa, realizacija kredita u vašem gradu – pokrivamo cijelu BiH.",
  alternates: { canonical: "/kupovina-na-rate" },
};

/**
 * Tekst i brojevi telefona za kupnju na rate — prema tekstu koji je dostavio salon (prosinac 2026.).
 * Ne mijenjati uvjete (rok, polog, iznos) bez potvrde vlasnika.
 */
const FINANCING_PHONE = "+387 61 330 001";
const SALON_LANDLINES = ["+387 32 830 176", "+387 32 830 225"];

const FACTS = [
  { icon: CalendarClock, title: "Do 120 mjeseci", text: "Sami birate ratu i rok otplate koji vam odgovara." },
  { icon: Wallet, title: "Bez pologa", text: "U izračunu koji vam dostavimo mjesečna rata uključuje sve troškove." },
  { icon: BadgeCheck, title: "Iznos nije ograničen", text: "Za skuplje vozilo možete kombinirati kredit i doplatu." },
  { icon: MapPin, title: "U vašem gradu", text: "Kredit realizirate u svom gradu – pokrivamo cijelu BiH." },
] as const;

const STEPS = [
  { title: "Odaberete vozilo", text: "Iz naše ponude odaberete automobil, a mi vam besplatno izračunamo mjesečnu ratu." },
  { title: "Mi pripremimo sve", text: "Savjetujemo vas, sastavimo službenu dokumentaciju o kupnji i dogovorimo sastanak u odabranoj financijskoj instituciji." },
  { title: "Potpišete u svom gradu", text: "U kratkom roku sve ispunite i potpišete u svom gradu, bez putovanja u Zenicu." },
  { title: "Preuzmete automobil", text: "Dođete k nama po svoj novi automobil. Pomažemo i oko registracije." },
] as const;

export default async function FinancingPage() {
  const settings = await getSiteSettings();

  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Početna", path: "/" }, { name: "Kupovina na rate", path: "/kupovina-na-rate" }])} />
      <PageHeader
        title="Kupovina na rate"
        description="U suradnji s našim partnerima omogućili smo kupnju automobila na rate uz vrlo jednostavan postupak – za zaposlene i umirovljenike, bez obzira na vrstu ugovora o radu i mjesto zaposlenja."
        crumbs={[{ name: "Početna", href: "/" }, { name: "Kupovina na rate" }]}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={phoneHref(FINANCING_PHONE)} className="btn btn-primary">
            <Phone className="size-4" aria-hidden="true" />
            <span className="tabular">{FINANCING_PHONE}</span>
          </a>
          <Link href="/vozila" className="btn btn-outline-dark">Pogledaj vozila</Link>
        </div>
      </PageHeader>

      {/* Ključne činjenice */}
      <section className="border-b border-line bg-surface" aria-label="Uvjeti ukratko">
        <dl className="wrap grid gap-x-8 gap-y-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {FACTS.map((f) => (
            <div key={f.title} className="flex gap-4">
              <f.icon className="mt-0.5 size-6 shrink-0 text-steel" strokeWidth={1.7} aria-hidden="true" />
              <div>
                <dt className="text-lg font-semibold">{f.title}</dt>
                <dd className="mt-1 text-[0.9375rem] text-ink-muted">{f.text}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      {/* Ključ u ruke */}
      <section className="wrap py-14 lg:py-20" aria-labelledby="postupak">
        <div className="max-w-2xl">
          <span className="block h-[3px] w-10 -skew-x-[28deg] bg-red" aria-hidden="true" />
          <h2 id="postupak" className="mt-4 text-[clamp(1.625rem,1.3rem+1.3vw,2.125rem)]">Po principu „ključ u ruke”</h2>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-muted">
            Za razliku od drugih, sve pripremamo i organiziramo umjesto vas. Ovo je trenutno jedna od najbržih opcija kupnje na rate na tržištu.
          </p>
        </div>
        <ol className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t-2 border-ink pt-5">
              <span className="tabular text-sm font-semibold text-red">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-2 text-lg">{s.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Tko može aplicirati + zamjena */}
      <section className="border-t border-line bg-surface">
        <div className="wrap grid gap-12 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div>
            <h2 className="flex items-center gap-3 text-[1.5rem] sm:text-[1.75rem]">
              <Handshake className="size-7 shrink-0 text-steel" strokeWidth={1.7} aria-hidden="true" />
              Tko može aplicirati?
            </h2>
            <div className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed text-ink-muted">
              <p>
                Kod nas za kredit mogu aplicirati sve strukture stanovništva – bez obzira jeste li stalno zaposleni ili ne, gdje radite
                (TR, obrt, UR, d.o.o. …) i koja su vaša trenutna kreditna zaduženja.
              </p>
              <p>
                Kupnja na rate moguća je čak i ako niste prijavljeni na mjestu rada, ako radite u inozemstvu ili se bavite privatnim,
                neregistriranim poslom – naši kreditni službenici pokušat će pronaći prihvatljivu opciju za vas.
              </p>
              <p>
                Realizaciju provodimo putem poslovnih banaka diljem BiH, leasing društava, mikrokreditnih organizacija (Mikrofin, EKI) i
                drugih financijskih institucija, ovisno o vašem radnom statusu. Važno je da možete dokazati redovita mjesečna primanja iz
                kojih ćete otplaćivati dogovorenu ratu.
              </p>
            </div>
          </div>
          <div>
            <h2 className="flex items-center gap-3 text-[1.5rem] sm:text-[1.75rem]">
              <Repeat className="size-7 shrink-0 text-steel" strokeWidth={1.7} aria-hidden="true" />
              Staro za novo
            </h2>
            <div className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed text-ink-muted">
              <p>
                Po dogovoru vaše vozilo preuzimamo u zamjenu po realnoj, tržišnoj cijeni uz besplatnu procjenu, a ostatak iznosa doplaćujete
                u ratama.
              </p>
              <p>
                Izračun mjesečnih rata, izrada ponude ili predračuna i procjena vašeg automobila su besplatni. Brzo i profesionalno
                rješavamo kreditnu i ostalu dokumentaciju – sve do registracije.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Kontakt za rate */}
      <section className="bg-asphalt text-white" aria-labelledby="rate-kontakt">
        <div className="wrap grid gap-10 py-14 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
          <div>
            <span className="block h-[3px] w-10 -skew-x-[28deg] bg-red" aria-hidden="true" />
            <h2 id="rate-kontakt" className="mt-4 text-[clamp(1.625rem,1.3rem+1.3vw,2.125rem)]">Informacije bez obveze kupnje</h2>
            <p className="mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-fog">
              Prije nego što se odlučite za bilo koji automobil, sve informacije o kupnji na rate, dokumentaciji za kredit i izvršenju ugovora
              dobit ćete pozivom ili porukom. Za tehničke informacije o vozilima i koordinaciju ponude javite se na prodajni broj.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/vozila" className="btn btn-primary">Pogledaj vozila</Link>
              {settings.olx_url && (
                <a href={settings.olx_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline-dark">
                  Naša ponuda na OLX.ba
                </a>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-sm border border-line-dark p-5 sm:p-6">
              <p className="text-sm text-fog">Kupnja na rate, dokumentacija za kredit</p>
              <a href={phoneHref(FINANCING_PHONE)} className="tabular mt-1 block text-[1.75rem] font-bold leading-tight sm:text-[2rem]" style={{ fontStretch: "120%" }}>
                {FINANCING_PHONE}
              </a>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={viberHref(FINANCING_PHONE)} className="btn btn-sm btn-outline-dark">
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Viber
                </a>
                <a href={whatsappHref(FINANCING_PHONE)} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-dark">
                  <MessageCircle className="size-4" aria-hidden="true" />
                  WhatsApp
                </a>
              </div>
            </div>

            <dl className="grid gap-4 rounded-sm border border-line-dark p-5 text-[0.9375rem] sm:grid-cols-2 sm:p-6">
              {settings.phone && (
                <div>
                  <dt className="text-sm text-fog">Prodaja i informacije o vozilima</dt>
                  <dd className="mt-1">
                    <a href={phoneHref(settings.phone)} className="tabular font-semibold hover:underline">{settings.phone}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-fog">Izložbeni salon</dt>
                <dd className="mt-1 space-y-0.5">
                  {SALON_LANDLINES.map((n) => (
                    <a key={n} href={phoneHref(n)} className="tabular block font-semibold hover:underline">{n}</a>
                  ))}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Napomena */}
      <section className="wrap py-10">
        <div className="flex gap-4 rounded-sm border border-line bg-surface p-5 sm:p-6">
          <FileText className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden="true" />
          <p className="text-[0.875rem] leading-relaxed text-ink-muted">
            <strong className="font-semibold text-ink">Napomena:</strong> odobrenje kredita i uvjeti financiranja ovise o procjeni kreditne
            sposobnosti klijenta i pravilima odabrane financijske institucije. Potpisani protokoli o suradnji znače da su financijske
            institucije prihvatile kvalitetu i načela poslovanja Auto Centra DEA, ali ne jamče da će svakom klijentu biti odobreno plaćanje
            na rate, u skladu s općim uvjetima kreditiranja.
          </p>
        </div>
      </section>
    </>
  );
}
