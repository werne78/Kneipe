import { useState } from 'react';
import type { Card, CardId, Rank, Suit } from '../../engine/types';
import type { CardTheme } from '../../themes/types';

export type GameModeId = 'skat' | 'schafkopf' | 'doppelkopf';

interface WizardStep {
  readonly title: string;
  readonly body: string;
  readonly bullets: readonly string[];
  readonly sampleCards?: readonly { suit: Suit; rank: Rank; caption?: string }[];
  readonly tip?: string;
}

const WIZARD_CONTENT: Record<GameModeId, { name: string; subtitle: string; steps: readonly WizardStep[] }> = {
  skat: {
    name: 'Skat (ISkO)',
    subtitle: '3 Spieler · 32 Karten · 1 gegen 2',
    steps: [
      {
        title: '1. Ziel & Kartenverteilung',
        body: 'Beim Skat spielen drei Spieler gegeneinander — immer ein Alleinspieler gegen die beiden anderen als Team.',
        bullets: [
          '32 Karten (7 bis Ass) mit insgesamt 120 Augen.',
          'Jeder erhält 10 Karten; 2 Karten liegen verdeckt im Skat.',
          'Um ein Farbspiel oder einen Grand zu gewinnen, braucht der Alleinspieler mindestens 61 Augen.',
        ],
        tip: 'Alle Augen im Überblick: Ass = 11, 10 = 10, König = 4, Ober/Dame = 3, Unter/Bube = 2, 9/8/7 = 0.',
      },
      {
        title: '2. Trümpfe & Rangfolge',
        body: 'In Farbspielen und beim Grand sind alle vier Unter (Buben) immer die höchsten Trümpfe:',
        bullets: [
          'Höchste Trümpfe: Eichel (♣) > Grün (♠) > Herz (♥) > Schellen (♦) Unter/Bube.',
          'Bei einem Farbspiel folgen darunter die restlichen Karten der Trumpffarbe (Ass, 10, König, Ober, 9, 8, 7).',
          'Bei Grand sind ausschließlich die 4 Unter Trumpf. Bei Null gibt es keine Trümpfe (10 reiht sich zwischen Unter und 9 ein).',
        ],
        sampleCards: [
          { suit: 'eichel', rank: 'unter', caption: '1. Trumpf' },
          { suit: 'gruen', rank: 'unter', caption: '2. Trumpf' },
          { suit: 'herz', rank: 'unter', caption: '3. Trumpf' },
          { suit: 'schellen', rank: 'unter', caption: '4. Trumpf' },
        ],
      },
      {
        title: '3. Reizen, Skat & Ansage',
        body: 'Vor dem Spiel wird durch Reizen ermittelt, wer Alleinspieler wird.',
        bullets: [
          'Mittelhand sagt Vorhand Reizwerte an (18, 20, 22, 23, 24 …). Der Gewinner reizt danach mit Hinterhand.',
          'Der Gewinner darf den Skat aufnehmen und 2 beliebige Karten drücken — oder ohne Skat „Hand" spielen (+1 Gewinnstufe).',
          'Danach sagt der Alleinspieler das Spiel an (Farbe, Grand oder Null).',
        ],
        tip: 'Achtung Überreizen: Dein erzielter Spielwert am Ende muss mindestens so hoch sein wie dein Reizgebot!',
      },
      {
        title: '4. Stichspiel & Bedienpflicht',
        body: 'Vorhand spielt die erste Karte aus. Es gilt strikte Bedienpflicht:',
        bullets: [
          'Wurde Trumpf angespielt (auch ein Unter!), musst du Trumpf bedienen.',
          'Wurde eine Fehlfarbe angespielt, musst du diese Farbe bedienen — Unter zählen dabei NICHT zu ihrer gedruckten Farbe!',
          'Hast du die angespielte Farbe nicht, darfst du stechen oder abwerfen.',
        ],
        tip: 'In Kneipe kannst du jederzeit auf eine ausgegraute Karte tippen — die App erklärt dir sofort konkret, warum sie nicht erlaubt ist.',
      },
      {
        title: '5. Spitzen & Abrechnung',
        body: 'Der Spielwert ergibt sich aus Spitzen („Mit" oder „Ohne" ununterbrochene höchste Trümpfe) plus Spielstufen mal Grundwert:',
        bullets: [
          'Grundwerte: Schellen/Karo = 9, Herz = 10, Grün/Pik = 11, Eichel/Kreuz = 12, Grand = 24.',
          'Null-Festwerte: Null = 23, Null Hand = 35, Null Ouvert = 46, Null Ouvert Hand = 59.',
          'Schneider (≥ 90 Augen) und Schwarz (alle 10 Stiche) erhöhen den Multiplikator. Verlorene Spiele zählen doppelt negativ.',
        ],
      },
    ],
  },
  schafkopf: {
    name: 'Schafkopf',
    subtitle: '4 Spieler · 32 Karten · 2 gegen 2 (oder 1 gegen 3)',
    steps: [
      {
        title: '1. Ziel & Kartenverteilung',
        body: 'Schafkopf ist das traditionsreiche bayerische Stichspiel für vier Spieler mit 32 Karten (120 Augen).',
        bullets: [
          'Jeder Spieler erhält 8 Karten — es werden 8 Stiche gespielt.',
          'Normalerweise spielen 2 gegen 2 (Sauspiel); bei Wenz oder Farbsolo spielt 1 gegen 3.',
          'Zum Gewinnen braucht die Spielerpartei mindestens 61 Augen.',
        ],
        tip: 'Die Kartenwerte sind identisch zum Skat: Ass (Sau) = 11, 10 = 10, König = 4, Ober = 3, Unter = 2.',
      },
      {
        title: '2. Die 14 Trümpfe im Schafkopf',
        body: 'Im Sauspiel (Normalspiel) gibt es ganze 14 Trümpfe in fester Reihenfolge:',
        bullets: [
          'Zuerst alle 4 Ober (Eichel > Grün > Herz > Schellen),',
          'danach alle 4 Unter (Eichel > Grün > Herz > Schellen),',
          'und darunter alle 6 übrigen Herz-Karten (Ass, 10, König, 9, 8, 7).',
        ],
        sampleCards: [
          { suit: 'eichel', rank: 'ober', caption: 'Höchster' },
          { suit: 'gruen', rank: 'ober', caption: '2. Ober' },
          { suit: 'eichel', rank: 'unter', caption: '5. Trumpf' },
          { suit: 'herz', rank: 'ass', caption: 'Herz Trumpf' },
        ],
      },
      {
        title: '3. Sauspiel & die geheime Rufsau',
        body: 'Der Clou am Schafkopf: Im Sauspiel sind die Teams am Anfang geheim!',
        bullets: [
          'Wer spielen will, ruft ein Fehlfarb-Ass („Sau“): Eichel-, Grün- oder Schellen-Sau.',
          'Bedingung: Du darfst diese Sau nicht selbst haben, musst aber mindestens eine andere Karte dieser Farbe halten.',
          'Wer die gerufene Sau auf der Hand hat, ist dein geheimer Partner — bis die Sau im Stich fällt!',
        ],
      },
      {
        title: '4. Wenz, Solo & Rufsau-Pflicht',
        body: 'Neben dem Sauspiel gibt es Solospiele (1 gegen 3) und eine wichtige Rufsau-Regel:',
        bullets: [
          'Wenz: Nur die 4 Unter sind Trumpf (alle Ober sind normale Farbkarten!).',
          'Farbsolo: Alle 4 Ober, alle 4 Unter und die gewählte Solofarbe sind Trumpf.',
          'Rufsau-Pflicht: Wird die gerufene Farbe angespielt, MUSS der Partner sofort die Rufsau zugeben; er darf sie vorher nicht abwerfen.',
        ],
      },
      {
        title: '5. Abrechnung & Laufende',
        body: 'Abgerechnet wird nach einem klaren Tarif mit Zuschlägen:',
        bullets: [
          'Grundtarif: Sauspiel = 10 Punkte, Wenz / Farbsolo = 50 Punkte.',
          'Zuschläge: Schneider (≥ 91 Augen oder ≤ 30) +10, Schwarz (alle 8 Stiche) +10.',
          'Laufende (ab 3 zusammenhängenden höchsten Trümpfen, beim Wenz ab 2): +10 je Laufendem.',
        ],
      },
    ],
  },
  doppelkopf: {
    name: 'Doppelkopf',
    subtitle: '4 Spieler · 48 Karten (doppelt!) · Re gegen Kontra',
    steps: [
      {
        title: '1. Doppeltes Deck & 240 Augen',
        body: 'Beim Doppelkopf werden zwei Decks gemischt (9 bis Ass) — jede Karte existiert exakt zweimal!',
        bullets: [
          '48 Karten insgesamt (240 Augen), jeder der 4 Spieler bekommt 12 Karten.',
          'Wichtige Doppel-Regel: Liegen zwei identische Karten im selben Stich, sticht die ZUERST gespielte!',
          'Ziel: Re gewinnt ab 121 Augen; Kontra reicht bereits ein Unentschieden (120 Augen)!',
        ],
      },
      {
        title: '2. Die 26 Trümpfe (Dullen, Damen, Buben, Karo)',
        body: 'Über die Hälfte aller Karten im Doppelkopf sind Trumpf:',
        bullets: [
          '1. Beide Herz 10 („Dullen“) — die stärksten Karten im ganzen Spiel!',
          '2. Alle 8 Damen/Ober (Kreuz/Eichel > Pik/Grün > Herz > Karo/Schellen).',
          '3. Alle 8 Buben/Unter (gleiche Farbfolge).',
          '4. Alle 8 Karo/Schellen-Karten (Ass = „Fuchs“, 10, König, 9).',
        ],
        sampleCards: [
          { suit: 'herz', rank: '10', caption: 'Dulle (#1)' },
          { suit: 'eichel', rank: 'ober', caption: 'Alte (Re)' },
          { suit: 'eichel', rank: 'unter', caption: 'Karlchen' },
          { suit: 'schellen', rank: 'ass', caption: 'Fuchs' },
        ],
      },
      {
        title: '3. Teams: Re gegen Kontra',
        body: 'Die Teams ergeben sich ganz ohne Reizen automatisch durch die beiden Kreuz-Damen (Eichel-Ober):',
        bullets: [
          'Wer eine Kreuz-Dame („Die Alte“) auf der Hand hat, gehört zum Team Re.',
          'Die beiden anderen Spieler bilden das Team Kontra.',
          'Besitzt ein Spieler beide Kreuz-Damen allein, spielt er ein Stilles Solo (1 gegen 3).',
        ],
        tip: 'Niemand weiß anfangs, wer zu wem gehört — erst wenn eine Kreuz-Dame gespielt oder Re/Kontra angesagt wird, lüftet sich das Geheimnis!',
      },
      {
        title: '4. Ansagen & Bedienpflicht',
        body: 'Du kannst deinem Team Selbstvertrauen zeigen und den Spielwert erhöhen:',
        bullets: [
          'Solange du noch mindestens 11 Karten hältst, kannst du „Re“ bzw. „Kontra“ ansagen (+2 Spielpunkte).',
          'Es gilt strenge Bedienpflicht: Trumpf auf Trumpf (inkl. Dullen, Damen, Buben, Karo) und Fehlfarbe auf Fehlfarbe.',
          'Schütze deinen Fuchs (Karo-Ass) — fängt der Gegner ihn ab, bekommt er einen Extrapunkt!',
        ],
      },
      {
        title: '5. Punkte & Sonderpunkte',
        body: 'Doppelkopf vergibt Punkte für Sieg, hohe Ergebnisse und legendäre Spielzüge:',
        bullets: [
          'Basis: +1 für Sieg, +1 „Gegen die Alten“ (wenn Kontra gewinnt), +1 je für Keine 90 / 60 / 30 / Schwarz.',
          'Doppelkopf-Sonderpunkt: +1 für jeden Stich mit 40 oder mehr Augen.',
          'Fuchs gefangen (+1) und Karlchen (+1, wenn Kreuz-Bube den 12. und letzten Stich macht).',
        ],
      },
    ],
  },
};

interface RulesWizardModalProps {
  game: GameModeId;
  theme: CardTheme;
  onClose: () => void;
  onStartGame?: (game: GameModeId) => void;
}

export function RulesWizardModal({
  game,
  theme,
  onClose,
  onStartGame,
}: RulesWizardModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const content = WIZARD_CONTENT[game];
  const step = content.steps[stepIndex];
  const total = content.steps.length;
  const isLast = stepIndex === total - 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        data-testid="rules-wizard-modal"
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-stone-950 border border-amber-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-4 pb-3 border-b border-stone-800 flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-amber-400 font-bold">
              Regel-Wizard · Schritt {stepIndex + 1} von {total}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
              {content.name}
            </h2>
            <p className="text-xs text-stone-400">{content.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-white px-2 py-1 text-sm cursor-pointer"
            aria-label="Wizard schließen"
          >
            ✕
          </button>
        </div>

        <div className="flex gap-1.5 px-5 pt-3">
          {content.steps.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Schritt ${idx + 1}`}
              className={`h-1.5 flex-1 rounded-full transition cursor-pointer ${
                idx <= stepIndex ? 'bg-amber-400' : 'bg-stone-800 hover:bg-stone-700'
              }`}
            />
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
          <h3 className="text-base sm:text-lg font-bold text-amber-200">{step.title}</h3>
          <p className="text-xs sm:text-sm text-stone-200 leading-relaxed">{step.body}</p>

          {step.sampleCards && (
            <div className="flex items-end justify-center gap-2.5 sm:gap-3 py-2 px-2 rounded-xl bg-emerald-950/50 border border-emerald-800/40">
              {step.sampleCards.map((sc) => {
                const sampleCard: Card = {
                  id: `${sc.suit}-${sc.rank}` as CardId,
                  suit: sc.suit,
                  rank: sc.rank,
                };
                return (
                  <div key={`${sc.suit}-${sc.rank}`} className="flex flex-col items-center gap-1">
                    <div className="w-15 h-22 sm:w-18 sm:h-27 shadow-lg">
                      {theme.renderCardFace(sampleCard)}
                    </div>
                    {sc.caption && (
                      <span className="text-[10px] font-semibold text-amber-200 text-center">
                        {sc.caption}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <ul className="space-y-2 text-xs sm:text-sm text-stone-300">
            {step.bullets.map((b) => (
              <li key={b} className="flex items-start gap-2 leading-relaxed">
                <span className="text-amber-400 font-bold mt-0.5">•</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          {step.tip && (
            <div className="rounded-xl bg-amber-950/40 border border-amber-500/30 p-3 text-xs text-amber-100 leading-relaxed">
              <strong className="text-amber-300">Tipp:</strong> {step.tip}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-stone-800 bg-stone-900/60 flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="wizard-prev"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-40 text-xs sm:text-sm font-semibold cursor-pointer transition"
          >
            ← Zurück
          </button>

          {!isLast ? (
            <button
              type="button"
              data-testid="wizard-next"
              onClick={() => setStepIndex((i) => Math.min(total - 1, i + 1))}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs sm:text-sm font-bold cursor-pointer transition"
            >
              Weiter →
            </button>
          ) : (
            <button
              type="button"
              data-testid="wizard-finish"
              onClick={() => {
                onClose();
                onStartGame?.(game);
              }}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold cursor-pointer transition"
            >
              {onStartGame ? `${content.name.split(' ')[0]} spielen!` : 'Verstanden ✓'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
