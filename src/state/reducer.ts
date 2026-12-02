import { BASE_RULES, DEFAULT_SELECTED, DEFAULT_TEST_HOST, GROUPS, SITES } from '../data/demo';
import { bundleHiding } from '../lib/derive';
import { sameHighlight } from '../lib/highlight';
import { orderedRules, rerouteSite } from '../lib/rules';
import type { Focus, Highlight, Mode, PolicyId, Rule } from '../types';

export type NavId = 'routing' | 'config' | 'live' | 'proxies' | 'rules' | 'logs' | 'settings';

/** "Rule added · Undo". `previous` is the custom-rule list to go back to. */
export interface Toast {
  id: number;
  text: string;
  previous: Rule[];
}

export interface AppState {
  mode: Mode;
  /** What the user clicked. Drives the details panel. */
  focus: Focus;
  /** What the pointer is over. Lights things up without changing the details panel. */
  hover: Highlight | null;
  baseRules: Rule[];
  /** Rules created by dragging; they sit above the base rules. */
  customRules: Rule[];
  /** Selected member per group: the awake cat in front of each basket. */
  selected: Record<string, string>;
  /** Policy whose "+N more" bundle is open. */
  expanded: PolicyId | null;
  testHost: string;
  systemProxy: boolean;
  /** Demo latency test running. */
  testing: boolean;
  toast: Toast | null;
  /** Number of toasts shown so far; gives each toast a unique id. */
  toastCount: number;
  /** Advances every few seconds; drives the demo traffic wobble. */
  tick: number;
  nav: NavId;
}

export type Action =
  | { type: 'setMode'; mode: Mode }
  | { type: 'toggleFocus'; focus: NonNullable<Focus> }
  | { type: 'setFocus'; focus: Focus }
  /** Focus a website and open its bundle if it is hidden in one. */
  | { type: 'focusSite'; siteId: string }
  | { type: 'hover'; spot: Highlight }
  | { type: 'unhover'; spot: Highlight }
  | { type: 'clearHover' }
  /** Drag-and-drop (or "Route via"): send one website to another policy. */
  | { type: 'reroute'; siteId: string; policy: PolicyId }
  | { type: 'undo' }
  | { type: 'dismissToast'; id: number }
  | { type: 'setRuleTarget'; ruleId: string; policy: PolicyId }
  | { type: 'removeRule'; ruleId: string }
  | { type: 'resetRules' }
  /** Wake a cat: make it the selected member of its group. */
  | { type: 'selectMember'; groupId: string; nodeId: string }
  | { type: 'setExpanded'; policy: PolicyId | null }
  | { type: 'setTestHost'; host: string }
  | { type: 'toggleSystemProxy' }
  | { type: 'setTesting'; testing: boolean }
  | { type: 'tick' }
  | { type: 'setNav'; nav: NavId };

const cloneRules = (rules: Rule[]) => rules.map((rule) => ({ ...rule }));

export const initialState: AppState = {
  mode: 'rule',
  focus: null,
  hover: null,
  baseRules: cloneRules(BASE_RULES),
  customRules: [],
  selected: { ...DEFAULT_SELECTED },
  expanded: null,
  testHost: DEFAULT_TEST_HOST,
  systemProxy: true,
  testing: false,
  toast: null,
  toastCount: 0,
  tick: 0,
  nav: 'routing',
};

const sameRules = (a: Rule[], b: Rule[]) => JSON.stringify(a) === JSON.stringify(b);

/** Opens the bundle that hides `siteId`, if any. */
function revealSite(state: AppState, siteId: string, customRules = state.customRules): PolicyId | null {
  const hiddenIn = bundleHiding(SITES, orderedRules(customRules, state.baseRules), state.mode, siteId);
  return hiddenIn ?? state.expanded;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setMode':
      return { ...state, mode: action.mode, hover: null, expanded: null };

    case 'toggleFocus': {
      const same = state.focus !== null && sameHighlight(state.focus, action.focus);
      return { ...state, focus: same ? null : action.focus };
    }

    case 'setFocus':
      return { ...state, focus: action.focus };

    case 'focusSite':
      return { ...state, focus: { kind: 'site', id: action.siteId }, expanded: revealSite(state, action.siteId) };

    case 'hover':
      return sameHighlight(state.hover, action.spot) ? state : { ...state, hover: action.spot };

    case 'unhover':
      return sameHighlight(state.hover, action.spot) ? { ...state, hover: null } : state;

    case 'clearHover':
      return state.hover ? { ...state, hover: null } : state;

    case 'reroute': {
      if (state.mode !== 'rule') return state;
      const site = SITES.find((item) => item.id === action.siteId);
      if (!site) return state;
      const previous = state.customRules;
      const customRules = rerouteSite(previous, state.baseRules, site, action.policy);
      const next: AppState = {
        ...state,
        customRules,
        focus: { kind: 'site', id: site.id },
        expanded: revealSite(state, site.id, customRules),
      };
      if (sameRules(previous, customRules)) return next;
      const had = previous.some((rule) => rule.siteId === site.id);
      const has = customRules.some((rule) => rule.siteId === site.id);
      const id = state.toastCount + 1;
      return {
        ...next,
        toastCount: id,
        toast: { id, text: has ? (had ? 'Rule updated' : 'Rule added') : 'Rule removed', previous },
      };
    }

    case 'undo':
      return state.toast ? { ...state, customRules: state.toast.previous, toast: null } : state;

    case 'dismissToast':
      return state.toast?.id === action.id ? { ...state, toast: null } : state;

    case 'setRuleTarget': {
      const retarget = (rule: Rule) => (rule.id === action.ruleId ? { ...rule, target: action.policy } : rule);
      return { ...state, baseRules: state.baseRules.map(retarget), customRules: state.customRules.map(retarget) };
    }

    case 'removeRule':
      return { ...state, customRules: state.customRules.filter((rule) => rule.id !== action.ruleId) };

    case 'resetRules':
      return { ...state, baseRules: cloneRules(BASE_RULES), customRules: [], toast: null, expanded: null };

    case 'selectMember': {
      const group = GROUPS.find((item) => item.id === action.groupId);
      if (!group || !group.members.includes(action.nodeId)) return state;
      return { ...state, selected: { ...state.selected, [group.id]: action.nodeId } };
    }

    case 'setExpanded':
      return { ...state, expanded: action.policy };

    case 'setTestHost':
      return { ...state, testHost: action.host };

    case 'toggleSystemProxy':
      return { ...state, systemProxy: !state.systemProxy };

    case 'setTesting':
      return { ...state, testing: action.testing };

    case 'tick':
      return { ...state, tick: state.tick + 1 };

    case 'setNav':
      return { ...state, nav: action.nav };

    default:
      return state;
  }
}
