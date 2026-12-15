// One icon per record type and per predicate, the same everywhere.
import {
  Search, ClipboardCheck, CircleHelp, GitMerge, Link2, Copy, ArrowDown, ArrowDownLeft, ArrowLeftRight, ArrowUp, ArrowUpRight, Lock, LockOpen, SearchX,
  CircleDashed, CircleMinus, CirclePlus, CircleQuestionMark, Contrast, EyeOff, FileText, Flag, FlaskConical, Landmark,
  Library, Lightbulb, MessageCircleCheck, Code, Server, Spline, MessageCircleX, MessageSquareText, Star, Swords, BookOpenText, Newspaper, Building2, PenLine, TriangleAlert, User, Bot, type LucideIcon,
} from 'lucide-react'
import { checks, formOf, FORM_WORDS, predicates, type AnyRecord } from './model.ts'

const ICONS: Record<string, LucideIcon> = {
  question: CircleQuestionMark,
  claim: MessageSquareText,
  finding: FlaskConical,
  paper: FileText,
  software: Code,
  org: Landmark,
  venue: Library,
  person: User,
  agent: Bot,
  supports: CirclePlus,
  opposes: CircleMinus,
  'inconclusive-on': CircleDashed,
  mixed: Contrast,
  contradicts: Swords,
  'possible-explanation': Lightbulb,
  'red-flag': Flag,
  check: ClipboardCheck,
  search: Search,
  'open-check': CircleHelp,
  settles: ClipboardCheck,
  proposes: Lightbulb,
  'narrows-claim': ArrowDown,
  pools: GitMerge,
  replicates: Copy,
  'responds-to': MessageSquareText,
  'may-share-data-with': Link2,
  'hosted-by': Server,
  'uses-software': Code,
  relation: Spline,
  caveat: TriangleAlert,
  disputes: MessageCircleX,
  endorses: MessageCircleCheck,
  'key-question': Star,
  'left-out': EyeOff,
  // Plain links, drawn where they meet their target
  'reported-in': BookOpenText,
  'published-in': Newspaper,
  affiliation: Building2,
  'written-by': PenLine,
  // How another question relates to this one
  Broader: ArrowUp,
  'More specific': ArrowDown,
  Related: ArrowLeftRight,
  // Citations between papers
  cites: ArrowUpRight,
  'cited-by': ArrowDownLeft,
  // Access to a paper
  open: LockOpen,
  'free copy': LockOpen,
  paywalled: Lock,
  'not found': SearchX,
}

/** The icon for a record type, predicate, relation or state. Only evidence has a colour, see style.css. */
export function Icon({ of }: { of: string }) {
  const Glyph = ICONS[of]
  return Glyph ? <Glyph className={`icon ${of.replace(' ', '-')}`} aria-hidden /> : null
}

const iconKey = (r: AnyRecord) => (r.type === 'assertion' ? r.predicate : r.type)

const kindOf = (r: AnyRecord) =>
  r.type === 'assertion' ? (r.check ? (r.answer === 'no' ? checks[r.check]?.problem : checks[r.check]?.label) : predicates[r.predicate].label)
    : r.type === 'org' ? 'institution or publisher' : r.type === 'paper' ? FORM_WORDS[formOf(r)].kind : r.type

export const Kind = ({ record }: { record: AnyRecord }) => <span className="kind"><Icon of={iconKey(record)} /><span>{kindOf(record)}</span></span>
