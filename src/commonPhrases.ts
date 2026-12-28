import type {
  ReplacementWord,
  WeakPhraseMatch,
  WordStrength,
} from "../shared/contract";

/* Common phrases kept locally so results appear while typing. Format: word|strength|meaning */
const COMMON_PHRASES: Record<string, string> = {
  "very good": `prime|2|First choice, for places and goods
splendid|3|Impressive, a little old-fashioned
terrific|3|Warm and enthusiastic
superb|4|Excellent in every detail
stellar|5|Far above the rest
exemplary|5|Good enough to copy`,
  "very bad": `poor|1|Below the expected standard
dismal|3|Bad enough to be depressing
lousy|3|Bad and annoying
dreadful|4|Unpleasant to go through
appalling|5|Bad enough to shock
atrocious|5|Extremely bad, almost offensive`,
  "very important": `significant|2|Large enough to matter
key|2|Central to the rest
essential|4|Can't be left out
crucial|4|Decides how things turn out
vital|5|Needed to survive or succeed
paramount|5|More important than anything else`,
  "very interesting": `engaging|2|Holds attention pleasantly
intriguing|3|Makes you want to know more
absorbing|3|Takes all your attention
compelling|4|Hard to turn away from
gripping|5|Exciting and tense
riveting|5|Impossible to look away from`,
  "very boring": `dry|1|Factual, with no life in it
bland|2|Without any character
tedious|3|Long, slow and repetitive
monotonous|4|Never changes
mind-numbing|5|So dull you stop thinking
soporific|5|Likely to put you to sleep`,
  "very beautiful": `lovely|1|Pleasant to look at
elegant|3|Graceful and simple
striking|3|Beautiful in a way you notice
stunning|4|Beautiful enough to stop you
exquisite|5|Delicate and finely made
breathtaking|5|Beautiful on a grand scale`,
  "very big": `large|1|Bigger than average
hefty|2|Big and heavy
massive|4|Big and solid
immense|4|Too big to measure easily
enormous|4|Far bigger than usual
colossal|5|Big on a giant scale`,
  "very small": `slight|1|Hardly noticeable
compact|2|Small by design
tiny|3|Small in a noticeable way
minute|4|Small enough to need care
minuscule|5|So small it barely counts
microscopic|5|Too small to see`,
  "a lot of": `several|1|More than two, not many
numerous|3|Many, counted one by one
ample|3|More than enough
abundant|4|Existing in large supply
countless|5|Too many to count
endless|5|Seeming never to stop`,
  "isn't enough": `wanting|1|Falls short of what was hoped
insufficient|2|Below a required amount
inadequate|3|Not good enough for the job
lacking|3|Noticeably missing
deficient|4|Missing something essential
scarce|5|Hard to find at all`,
  "very full": `packed|3|Filled with people or things
crowded|3|Full of people, uncomfortably
crammed|4|Filled by force
brimming|4|Full to the edge
bursting|5|Too full to hold more
saturated|5|Unable to take in any more`,
  "very expensive": `pricey|2|Costs more than you'd like
costly|3|Takes a lot of money or harm
steep|3|Too high for what you get
lavish|4|Expensive and showy
exorbitant|5|Unreasonably high
prohibitive|5|So high it stops people buying`,
  "very happy": `content|1|Quietly satisfied
cheerful|2|Visibly in good spirits
delighted|3|Pleased by something specific
thrilled|4|Happy and excited
elated|5|Lifted by success
ecstatic|5|Overwhelmed with happiness`,
  "very sad": `glum|1|Low and showing it
downcast|2|Visibly discouraged
sorrowful|3|Full of deep sadness
miserable|4|Unhappy in every way
heartbroken|5|Crushed by a loss
devastated|5|Shattered by shock and grief`,
  "very angry": `irritated|1|Bothered, but in control
indignant|3|Angry at something unfair
irate|4|Angry and showing it
furious|4|Full of strong anger
livid|5|Too angry to hide it
incensed|5|Made extremely angry by an act`,
  "very tired": `weary|2|Tired over a long time
fatigued|2|Clinical and neutral
drained|3|Emptied of energy
frazzled|3|Tired and on edge
exhausted|5|Nothing left
depleted|4|Used up completely`,
  "very scared": `uneasy|1|Sensing something is wrong
fearful|2|Expecting something bad
alarmed|3|Suddenly aware of danger
frightened|3|Afraid of a clear threat
terrified|5|Overcome by fear
petrified|5|Too afraid to move`,
  "very surprised": `startled|2|Surprised for a moment
taken aback|2|Surprised and slightly put off
amazed|3|Surprised and impressed
astonished|4|Hardly able to believe it
stunned|5|Too surprised to react
dumbfounded|5|Left without words`,
  "very smart": `bright|2|Quick to learn
sharp|3|Notices things fast
astute|4|Reads people and situations well
shrewd|4|Clever about getting results
gifted|4|Born with unusual talent
brilliant|5|Exceptionally clever`,
  "very kind": `considerate|2|Thinks of others first
warm|2|Friendly and welcoming
generous|3|Gives freely
compassionate|4|Moved to help those in pain
benevolent|4|Kind from a position of power
selfless|5|Puts others above self`,
  "very brave": `plucky|2|Brave against the odds
bold|2|Willing to take risks
courageous|3|Acts despite fear
fearless|4|Shows no fear
valiant|4|Brave and determined
heroic|5|Brave at great cost`,
  "very rude": `curt|1|Short to the point of rudeness
impolite|1|Breaks good manners
disrespectful|3|Shows no regard
insolent|4|Rude to someone in charge
obnoxious|5|Rude and unbearable
contemptuous|5|Shows open scorn`,
  "very stubborn": `firm|1|Won't be moved easily
headstrong|3|Set on having their own way
adamant|4|Refuses to change position
obstinate|4|Refuses even good reasons
pigheaded|4|Stubborn and foolish
intransigent|5|Rejects every compromise`,
  "very careful": `cautious|2|Avoids risk
attentive|2|Watching and listening closely
thorough|3|Leaves nothing out
vigilant|4|Always watching for danger
meticulous|5|Careful with every detail
scrupulous|5|Careful to do what is right`,
  "very hot": `sultry|2|Hot and humid
sweltering|4|Hot enough to make you suffer
boiling|4|Uncomfortably hot
scorching|5|Hot enough to burn
blistering|5|Fiercely hot
searing|5|Intensely hot, often painful`,
  "very cold": `chilly|1|Cold enough to notice
brisk|1|Cold but refreshing
bitter|4|Painfully cold
freezing|4|Extremely cold
frigid|4|Cold and unwelcoming
glacial|5|Cold as ice`,
  "very old": `aging|1|Starting to show its years
dated|2|Old enough to look out of style
elderly|2|Respectful, for people
antique|3|Old and valuable
ancient|5|From the distant past
archaic|5|So old it's no longer used`,
  "very dirty": `grubby|2|Lightly soiled from use
grimy|3|Covered in ground-in dirt
soiled|2|Stained or marked
filthy|4|Dirty all over
squalid|5|Dirty from poverty or neglect
foul|5|Dirty and disgusting`,
  "very clean": `tidy|1|Clean and in order
spotless|4|Without a mark
gleaming|3|Clean enough to shine
immaculate|5|Perfectly clean and neat
pristine|5|As if never touched
sterile|5|Free of germs`,
  "very quiet": `hushed|2|Made quiet on purpose
subdued|2|Quieter than usual
reserved|2|Keeps thoughts private
muted|3|Softened
silent|5|Making no sound
inaudible|5|Too quiet to hear`,
  "walk slowly": `stroll|1|Walk for pleasure
amble|1|Walk with no hurry
wander|2|Walk with no clear route
plod|3|Walk heavily and steadily
shuffle|3|Walk without lifting your feet
trudge|5|Walk with great effort`,
  "run fast": `jog|1|Run at an easy pace
dash|3|Run a short way in a hurry
race|4|Run to beat a rival or the clock
sprint|5|Run at full speed
bolt|5|Run off suddenly
hurtle|5|Move fast and out of control`,
  "speak loudly": `call|1|Speak so others can hear
declare|2|State openly and firmly
shout|3|Speak at full volume
yell|4|Shout from anger or excitement
bellow|5|Shout in a deep roar
holler|4|Shout to get attention`,
  "look closely": `glance|1|Look quickly
observe|2|Watch in order to learn
study|3|Look with full attention
examine|4|Look for detail or damage
inspect|4|Check against a standard
scrutinize|5|Examine for any fault`,
  "get better": `improve|2|Become better in any way
recover|3|Return to health or strength
progress|2|Move forward by steps
rally|4|Recover after a bad spell
flourish|5|Grow strongly and do well
thrive|5|Do extremely well`,
  "make clear": `explain|1|Give the reasons or details
clarify|2|Remove confusion
spell out|3|Say in full, leaving nothing to guess
illustrate|3|Show by example
pinpoint|4|Identify exactly
crystallize|5|Turn a vague idea into a clear one`,
};

const COMMON_KEYS = Object.keys(COMMON_PHRASES);

function parseWordsForPhrase(phrase: string): ReplacementWord[] {
  const rawBlock = COMMON_PHRASES[phrase] ?? "";
  return rawBlock
    .split("\n")
    .map((line) => {
      const [word = "", rawStrength = "3", meaning = ""] = line.split("|");
      const strength = Number(rawStrength) as WordStrength;
      return { word, strength, meaning, swap: word };
    })
    .sort((left, right) => left.strength - right.strength);
}

const PARSED_WORDS: Record<string, ReplacementWord[]> = Object.fromEntries(
  COMMON_KEYS.map((phrase) => [phrase, parseWordsForPhrase(phrase)]),
);

function flattenQuotesAndCase(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
}

function normalizePhrase(text: string): string {
  return flattenQuotesAndCase(text).replace(/\s+/g, " ").trim();
}

function capitalize(word: string): string {
  return word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word;
}

export function isPartwayThroughCommonPhrase(text: string): boolean {
  const normalized = normalizePhrase(text);
  return COMMON_KEYS.some(
    (phrase) =>
      phrase.startsWith(normalized) || phrase.startsWith(`very ${normalized}`),
  );
}

interface PositionedMatch {
  startIndex: number;
  match: WeakPhraseMatch;
}

export function findLocalMatches(text: string): WeakPhraseMatch[] {
  const normalizedWithoutPunctuation = normalizePhrase(text).replace(
    /[.!?]+$/,
    "",
  );
  const wholeMatch = COMMON_KEYS.find(
    (phrase) =>
      phrase === normalizedWithoutPunctuation ||
      phrase === `very ${normalizedWithoutPunctuation}`,
  );
  if (wholeMatch) {
    return [{ weak: text.trim(), words: PARSED_WORDS[wholeMatch] ?? [] }];
  }

  const lowered = flattenQuotesAndCase(text);
  const matchedSpans: PositionedMatch[] = [];

  for (const phrase of COMMON_KEYS) {
    const pattern = new RegExp(`\\b${phrase.replace(/ /g, "\\s+")}\\b`, "g");
    for (const regexMatch of lowered.matchAll(pattern)) {
      if (regexMatch.index === undefined) {
        continue;
      }

      let startIndex = regexMatch.index;
      const endIndex = startIndex + regexMatch[0].length;
      const precedingArticle = /\b(an?)\s+$/.exec(lowered.slice(0, startIndex));
      if (precedingArticle) {
        startIndex = precedingArticle.index;
      }

      const weak = text.slice(startIndex, endIndex);
      const startsUppercase = /^[A-Z]/.test(weak);
      const baseWords = PARSED_WORDS[phrase] ?? [];

      matchedSpans.push({
        startIndex,
        match: {
          weak,
          words: baseWords.map((replacement) => {
            let swapText =
              phrase === "isn't enough"
                ? replacement.word === "wanting"
                  ? "is found wanting"
                  : `is ${replacement.word}`
                : replacement.word;
            if (precedingArticle) {
              swapText = `${/^[aeiou]/.test(swapText) ? "an " : "a "}${swapText}`;
            }
            return {
              ...replacement,
              swap: startsUppercase ? capitalize(swapText) : swapText,
            };
          }),
        },
      });
    }
  }

  return matchedSpans
    .sort((left, right) => left.startIndex - right.startIndex)
    .map((positionedMatch) => positionedMatch.match);
}
