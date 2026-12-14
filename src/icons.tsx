// One icon per record type and per predicate, the same everywhere.
import {
  CircleDashed, CircleMinus, CirclePlus, CircleQuestionMark, Contrast, EyeOff, FileText, Flag, FlaskConical, Glasses, Landmark,
  Library, Lightbulb, MessageCircleX, MessageSquareText, Swords, TriangleAlert, User, Bot, type LucideIcon,
} from 'lucide-react'
import { flags, predicates, type AnyRecord } from './model.ts'

const ICONS: Record<string, LucideIcon> = {
  question: CircleQuestionMark,
  claim: MessageSquareText,
  finding: FlaskConical,
  paper: FileText,
  interpretation: Glasses,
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
  caveat: TriangleAlert,
  disputes: MessageCircleX,
  'left-out': EyeOff,
}

/** The icon for a record type, predicate or state. Only evidence has a colour, see style.css. */
export function Icon({ of }: { of: string }) {
  const Glyph = ICONS[of]
  return Glyph ? <Glyph className={`icon ${of}`} aria-hidden /> : null
}

const iconKey = (r: AnyRecord) => (r.type === 'assertion' ? r.predicate : r.type)

const kindOf = (r: AnyRecord) =>
  r.type === 'assertion' ? (r.flag ? `Red flag: ${flags[r.flag]}` : predicates[r.predicate].label) : r.type === 'org' ? 'institution or publisher' : r.type

export const Kind = ({ record }: { record: AnyRecord }) => <span className="kind"><Icon of={iconKey(record)} /><span>{kindOf(record)}</span></span>
