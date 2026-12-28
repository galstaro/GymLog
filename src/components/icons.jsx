// Our own glyphs, drawn to sit well next to iOS system UI. (SF Symbols can't be
// shipped here: Apple licenses them for Apple platforms only, and this code also
// builds the web and Android apps.)
const S = ({ size = 20, children, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }} {...p}>{children}</svg>
)

export const ChevronRight = () => <S size={14} strokeWidth="3" style={{ color: 'rgba(235,235,245,.3)', flexShrink: 0 }}><path d="M8 4l8 8-8 8" /></S>
export const BackIcon = () => <S size={22} strokeWidth="2.4"><path d="M15 4l-8 8 8 8" /></S>
export const SearchIcon = () => <S size={18} strokeWidth="2.2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></S>
export const PlusIcon = p => <S strokeWidth="2.6" {...p}><path d="M12 5v14M5 12h14" /></S>
export const CheckIcon = p => <S strokeWidth="3" {...p}><path d="M5 12.5l4.5 4.5L19 7" /></S>
export const MoreIcon = () => <S size={22} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></S>
export const RepeatIcon = () => <S><path d="M4 11V9a3 3 0 013-3h12M16 3l3 3-3 3M20 13v2a3 3 0 01-3 3H5M8 21l-3-3 3-3" /></S>
export const ListIcon = () => <S><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></S>
export const PencilIcon = () => <S size={16}><path d="M15 5l4 4L8 20H4v-4L15 5z" /></S>
export const TimerIcon = () => <S size={15} strokeWidth="2.4"><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5" /></S>
export const TrophyIcon = p => <S {...p}><path d="M7 4h10v6a5 5 0 01-10 0V4zM7 6H4c0 3 1.2 5 3.5 5M17 6h3c0 3-1.200 5-3.5 5M12 15v4M8 20h8" /></S>
export const LockIcon = p => <S {...p}><rect x="5" y="11" width="14" height="9" rx="2.5" fill="currentColor" /><path d="M8 11V8a4 4 0 018 0v3" /></S>
export const FlameIcon = ({ size = 18 }) => <S size={size} fill="currentColor" stroke="none"><path d="M12 2c1 3.500 5.500 6 5.500 11a5.500 5.500 0 11-11 0c0-2.200 1-3.800 2.300-5 .2 1.600 1 2.700 2.200 3.200C10.600 8.200 11 5 12 2z" /></S>

// Tab bar: filled, as the HIG recommends
const T = ({ children }) => <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{children}</svg>
const TABS = {
  home: <T><path d="M11.300 3.300a1.100 1.100 0 011.400 0l8 6.700c.5.400.2 1.200-.4 1.200H19V19a1.500 1.500 0 01-1.500 1.500H14.500V15a1 1 0 00-1-1h-3a1 1 0 00-1 1v5.500H6.500A1.500 1.500 0 015 19v-7.800H3.700c-.6 0-.9-.8-.4-1.200l8-6.700z" /></T>,
  workout: <T><rect x="1.500" y="9" width="3" height="6" rx="1.200" /><rect x="5" y="6.500" width="3.500" height="11" rx="1.300" /><rect x="15.500" y="6.500" width="3.500" height="11" rx="1.300" /><rect x="19.500" y="9" width="3" height="6" rx="1.200" /><rect x="8" y="10.800" width="8" height="2.400" /></T>,
  progress: <T><rect x="3" y="13" width="4.500" height="7.500" rx="1.300" /><rect x="9.750" y="8.500" width="4.500" height="12" rx="1.300" /><rect x="16.500" y="3.500" width="4.500" height="17" rx="1.300" /></T>,
  settings: <T><path fillRule="evenodd" d="M10.300 2.500h3.400l.5 2.500 1.700.7 2.100-1.400 2.400 2.400-1.400 2.100.7 1.700 2.500.5v3.400l-2.500.5-.7 1.700 1.400 2.100-2.400 2.400-2.100-1.400-1.700.7-.5 2.500h-3.400l-.5-2.500-1.700-.7-2.100 1.400-2.400-2.400L5 16.100l-.7-1.700-2.500-.5v-3.400l2.500-.5L5 8.300 3.600 6.200 6 3.800l2.100 1.400 1.700-.7.5-2zM12 8.400a3.800 3.800 0 100 7.600 3.800 3.800 0 000-7.600z" clipRule="evenodd" /></T>,
}
export const TabIcon = ({ id }) => TABS[id]
