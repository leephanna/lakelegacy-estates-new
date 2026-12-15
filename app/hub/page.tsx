import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isMember } from '../../lib/workspace';
import { training } from '../../lib/training.mjs';
import Practice from './practice';
import styles from '../workspace.module.css';

export default async function Hub() {
  if (!await isMember()) redirect('/jamie');
  return <main className={styles.shell}>
    <Link href="/jamie">← Jamie Hub</Link>
    <header><small>LAKE &amp; LEGACY · TRAINING</small>
      <h1>Confidence Hub</h1><p>Prepare for a showing or practice one conversation.</p></header>
    <Practice data={training} />
    <footer>Adapted from Confidence Hub · © AI4U, LLC · Lee Hanna</footer>
  </main>;
}
