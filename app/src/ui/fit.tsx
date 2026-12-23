// A name that gets smaller when it's long, so that everything beside it stays where it is. It's never under 13 px.
export const Fit = ({ words }: { words: string }) => <span class="fits" style={{ '--letters': Math.max(words.length, 1) }}><span>{words}</span></span>
