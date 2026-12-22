"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/cards/Card";
import { Button } from "@/components/ui";
import { fullDeck } from "@/lib/poker/cards";
import { categoryOf, describe, evaluate } from "@/lib/poker/evaluator";
import { makeRng, shuffle, type Rng } from "@/lib/poker/rng";
import s from "../learn.module.css";

const ROUNDS = 8;
// Categories to aim for, weighted so every ranking turns up.
const TARGETS = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8];

function dealCategory(deck: string[], target: number, rng: Rng): string[] {
  for (let tries = 0; tries < 300000; tries++) {
    const hand = shuffle(deck, rng).slice(0, 5);
    if (categoryOf(evaluate(hand)) === target) return hand;
  }
  return shuffle(deck, rng).slice(0, 5);
}

function newRound(rng: Rng) {
  const deck = fullDeck();
  let a = TARGETS[Math.floor(rng() * TARGETS.length)];
  let b = TARGETS[Math.floor(rng() * TARGETS.length)];
  // Same category half the time, so kickers matter too.
  if (rng() < 0.35) b = a;
  if (a === 8 && b === 8) b = 7;
  const left = dealCategory(deck, a, rng);
  const right = dealCategory(deck.filter((c) => !left.includes(c)), b, rng);
  return { left, right };
}

type Answer = "left" | "right" | "split";

export function HandRankQuiz() {
  const [rng] = useState(() => makeRng(Date.now() % 1e9));
  const [round, setRound] = useState<{ left: string[]; right: string[] } | null>(null);
  const [n, setN] = useState(1);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<Answer | null>(null);

  const deal = useCallback(() => {
    setRound(newRound(rng));
    setPicked(null);
  }, [rng]);
  useEffect(() => deal(), [deal]);

  if (!round) return <div className={s.demo}>Shuffling…</div>;
  const l = evaluate(round.left);
  const r = evaluate(round.right);
  const truth: Answer = l > r ? "left" : r > l ? "right" : "split";
  const finished = n > ROUNDS;

  const answer = (a: Answer) => {
    if (picked) return;
    setPicked(a);
    if (a === truth) setScore((x) => x + 1);
  };

  return (
    <section className={s.demo} aria-labelledby="quiz-title">
      <h3 id="quiz-title" className={s.demoTitle}>
        Try it: which hand wins?
      </h3>
      {finished ? (
        <div className={s.quizDone}>
          <p>
            You got <strong>{score}</strong> of {ROUNDS} right.{" "}
            {score >= 7 ? "Your bot’s evaluator would be proud." : "The ranking table above is worth one more look."}
          </p>
          <Button
            variant="primary"
            onClick={() => {
              setN(1);
              setScore(0);
              deal();
            }}
          >
            Play again
          </Button>
        </div>
      ) : (
        <>
          <p className={s.demoMeta}>
            Hand {n} of {ROUNDS} · score {score}
          </p>
          <div className={s.quizHands}>
            {(["left", "right"] as const).map((side) => (
              <div key={side} className={s.quizHand} data-win={picked && (truth === side || truth === "split") ? true : undefined}>
                <span className={s.quizLabel}>{side === "left" ? "Left" : "Right"}</span>
                <div className={s.cardRow}>
                  {round[side].map((c) => (
                    <Card key={c} card={c} />
                  ))}
                </div>
                {picked ? <span className={s.quizName}>{describe(side === "left" ? l : r)}</span> : null}
              </div>
            ))}
          </div>
          <div className={s.quizButtons} role="group" aria-label="Your answer">
            <Button onClick={() => answer("left")} disabled={!!picked} variant={picked === "left" ? "primary" : "secondary"}>
              Left wins
            </Button>
            <Button onClick={() => answer("split")} disabled={!!picked} variant={picked === "split" ? "primary" : "secondary"}>
              Split pot
            </Button>
            <Button onClick={() => answer("right")} disabled={!!picked} variant={picked === "right" ? "primary" : "secondary"}>
              Right wins
            </Button>
          </div>
          <div aria-live="polite" className={s.quizResult}>
            {picked ? (
              <>
                <p>
                  {picked === truth ? "Right." : "Not quite."} {truth === "split" ? "It’s a split: the hands are exactly equal." : `${truth === "left" ? "Left" : "Right"} wins with ${describe(truth === "left" ? l : r)}.`}
                </p>
                <Button
                  variant="primary"
                  onClick={() => {
                    setN((x) => x + 1);
                    deal();
                  }}
                >
                  {n === ROUNDS ? "See your score" : "Next hand"}
                </Button>
              </>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
