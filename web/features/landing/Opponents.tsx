import { HouseBots } from "@/features/house/HouseBots";
import s from "./landing.module.css";

/** The house bots, on the felt: who you practise against. */
export function Opponents() {
  return (
    <section className={`night ${s.ladder}`} aria-labelledby="house-title">
      <div className="wrap">
        <div className={s.houseHead}>
          <h2 id="house-title" className={s.h2}>
            Beat the house first
          </h2>
          <p>Five bots come with the library. Work your way up on your own computer, then take on everyone else’s.</p>
        </div>
        <HouseBots />
      </div>
    </section>
  );
}
