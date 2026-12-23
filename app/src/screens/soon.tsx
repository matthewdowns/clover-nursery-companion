// Stands in for a screen that isn't built yet
import { Sheet } from '../ui/sheet.tsx'

export const Soon = ({ title }: { title: string }) => <Sheet title={title}><p class="note">Not built yet.</p></Sheet>
export const SoonPage = ({ title }: { title: string }) => <section class="place"><header><h1>{title}</h1></header></section>
