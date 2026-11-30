import { BASE_RULES, DEFAULT_GLOBAL_NODE_ID, DEFAULT_TEST_HOST } from '../data/demo';
import { rerouteSite } from '../lib/rules';
import type { Focus, Mode, Rule, Site } from '../types';

export type NavId = 'routing' | 'proxies' | 'rules' | 'logs' | 'settings';

export interface AppState {
  mode: Mode;
  focus: Focus;
  /** Node used by every website in Global mode. */
  globalNodeId: string;
  baseRules: Rule[];
  /** Rules created by dragging; they sit above the base rules. */
  customRules: Rule[];
  testHost: string;
  systemProxy: boolean;
  /** Advances every few seconds; drives the demo traffic wobble. */
  tick: number;
  nav: NavId;
}

export type Action =
  | { type: 'setMode'; mode: Mode }
  | { type: 'toggleFocus'; focus: Exclude<Focus, null> }
  | { type: 'setFocus'; focus: Focus }
  | { type: 'clickNode'; nodeId: string }
  | { type: 'reroute'; site: Site; nodeId: string }
  | { type: 'setRuleTarget'; ruleId: string; nodeId: string }
  | { type: 'removeRule'; ruleId: string }
  | { type: 'resetRules' }
  | { type: 'setTestHost'; host: string }
  | { type: 'toggleSystemProxy' }
  | { type: 'tick' }
  | { type: 'setNav'; nav: NavId };

const cloneRules = (rules: Rule[]) => rules.map((rule) => ({ ...rule }));

export const initialState: AppState = {
  mode: 'rule',
  focus: null,
  globalNodeId: DEFAULT_GLOBAL_NODE_ID,
  baseRules: cloneRules(BASE_RULES),
  customRules: [],
  testHost: DEFAULT_TEST_HOST,
  systemProxy: true,
  tick: 0,
  nav: 'routing',
};

function sameFocus(a: Focus, b: Focus): boolean {
  return a !== null && b !== null && a.kind === b.kind && a.id === b.id;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setMode':
      return { ...state, mode: action.mode };

    case 'toggleFocus':
      return { ...state, focus: sameFocus(state.focus, action.focus) ? null : action.focus };

    case 'setFocus':
      return { ...state, focus: action.focus };

    case 'clickNode': {
      const focus: Focus = { kind: 'node', id: action.nodeId };
      // In Global mode, clicking a cat picks the cat that carries everything.
      if (state.mode === 'global') return { ...state, globalNodeId: action.nodeId, focus };
      return { ...state, focus: sameFocus(state.focus, focus) ? null : focus };
    }

    case 'reroute':
      if (state.mode !== 'rule') return state;
      return {
        ...state,
        customRules: rerouteSite(state.customRules, state.baseRules, action.site, action.nodeId),
        focus: { kind: 'site', id: action.site.id },
      };

    case 'setRuleTarget': {
      const retarget = (rule: Rule) => (rule.id === action.ruleId ? { ...rule, target: action.nodeId } : rule);
      return {
        ...state,
        baseRules: state.baseRules.map(retarget),
        customRules: state.customRules.map(retarget),
      };
    }

    case 'removeRule':
      return { ...state, customRules: state.customRules.filter((rule) => rule.id !== action.ruleId) };

    case 'resetRules':
      return { ...state, baseRules: cloneRules(BASE_RULES), customRules: [] };

    case 'setTestHost':
      return { ...state, testHost: action.host };

    case 'toggleSystemProxy':
      return { ...state, systemProxy: !state.systemProxy };

    case 'tick':
      return { ...state, tick: state.tick + 1 };

    case 'setNav':
      return { ...state, nav: action.nav };

    default:
      return state;
  }
}
