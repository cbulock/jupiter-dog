import Link from "next/link";
import Image from "next/image";
import BreedChart from "@/components/BreedChart";
import styles from "./facts.module.css";

export const metadata = {
  title: "Meet Jupiter — Life of Jupiter",
  description: "Meet Jupiter: born June 27, 2018. A little Beagle, a little Chihuahua, and a whole lot of good dog.",
};

export default function Facts() {
  return (
    <div className={styles.facts}>
      <Link href="/" className={styles.back}><span aria-hidden="true">←</span> Back to photos</Link>
      <div className={styles.profile}>
        <div className={styles.portrait}>
          <Image src="/headshot.jpg" alt="Jupiter smiling for his close-up" width={700} height={700} priority sizes="(max-width: 700px) 85vw, 40vw" />
          <span className={styles.tape} aria-hidden="true" />
        </div>
        <div className={styles.about}>
          <h1>Meet Jupiter<span>.</span></h1>
          <p className={styles.subtitle}>Big ears. Bigger personality.</p>
          <div className={styles.dates}>
            <div><svg className={styles.dateIcon} width="22" height="24" viewBox="0 0 22 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 2c0 2-3 3-3 5a3 3 0 0 0 6 0c0-2-2-3-3-5Z M8 12h6v10H8z M8 18l6-3" /></svg><h2>Birthday</h2><time dateTime="2018-06-27">June 27, 2018</time></div>
            <div><span className={styles.dateIcon} aria-hidden="true">♡</span><h2>Gotcha day</h2><time dateTime="2018-09-01">September 1, 2018</time></div>
          </div>
          <section className={styles.breedSection} aria-labelledby="breed-title">
            <div className={styles.breedHeading}><h2 id="breed-title">Breed mix</h2></div>
            <BreedChart />
          </section>
        </div>
      </div>
      <div className={styles.invitation}><Link href="/">Back to photos <span aria-hidden="true">↗</span></Link></div>
    </div>
  );
}
