import { getNextBid } from '../../engine/bidding';
import { getSeatRole, SEAT_ROLE_NAMES } from '../../engine/deck';
import type { BiddingState, PlayerIndex } from '../../engine/types';

interface BiddingPanelProps {
  bidding: BiddingState;
  dealer: PlayerIndex;
  playerNames: readonly [string, string, string];
  isHumanTurn: boolean;
  onBid: (value: number) => void;
  onHold: () => void;
  onPass: () => void;
}

export function BiddingPanel({
  bidding,
  dealer,
  playerNames,
  isHumanTurn,
  onBid,
  onHold,
  onPass,
}: BiddingPanelProps) {
  const nextBid = getNextBid(bidding.currentBid);
  const humanRole = SEAT_ROLE_NAMES[getSeatRole(0, dealer)];
  const activePlayer = bidding.awaitingResponse ? bidding.listener : bidding.teller;

  const statusText = bidding.step === 'VH_FINAL'
    ? `${playerNames[bidding.teller]} (Vorhand) entscheidet: 18 sagen oder einpassen.`
    : bidding.awaitingResponse
      ? `${playerNames[bidding.teller]} sagt ${bidding.currentBid} — ${playerNames[bidding.listener]} hört.`
      : `${playerNames[bidding.teller]} sagt ${playerNames[bidding.listener]} an.`;

  return (
    <div
      data-testid="bidding-panel"
      className="w-full max-w-md rounded-2xl bg-stone-950/85 border border-amber-500/30 p-4 shadow-2xl backdrop-blur-sm text-center"
    >
      <div className="flex items-center justify-between text-xs text-stone-400 mb-2">
        <span>Reizen (ISkO)</span>
        <span className="px-2 py-0.5 rounded-full bg-stone-800 text-amber-300 font-medium">
          Du bist {humanRole}
        </span>
      </div>

      <div className="text-3xl font-black text-amber-300 tracking-tight my-1">
        {bidding.currentBid > 0 ? `${bidding.currentBid}` : '—'}
      </div>
      <p className="text-xs sm:text-sm text-stone-300 mb-4">{statusText}</p>

      {isHumanTurn ? (
        <div className="flex items-center justify-center gap-3">
          {bidding.awaitingResponse ? (
            <button
              type="button"
              data-testid="btn-bid-hold"
              onClick={onHold}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base shadow-lg cursor-pointer transition"
            >
              Ja ({bidding.currentBid} halten)
            </button>
          ) : (
            nextBid !== null && (
              <button
                type="button"
                data-testid="btn-bid-say"
                onClick={() => onBid(nextBid)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-sm sm:text-base shadow-lg cursor-pointer transition"
              >
                {nextBid} sagen
              </button>
            )
          )}
          <button
            type="button"
            data-testid="btn-bid-pass"
            onClick={onPass}
            className="flex-1 py-2.5 px-4 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-100 font-semibold text-sm sm:text-base cursor-pointer transition"
          >
            Passe
          </button>
        </div>
      ) : (
        <div className="text-xs text-amber-200/80 animate-pulse py-2">
          {playerNames[activePlayer]} überlegt …
        </div>
      )}
    </div>
  );
}
