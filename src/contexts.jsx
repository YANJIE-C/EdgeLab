import {createContext,useContext,useMemo,useRef} from 'react'

// A code edit changes PracticeContext. A journal save, route change or new
// catalogue is independent. Components opt in to the state that they display.
export const CatalogContext=createContext(null)
export const JournalContext=createContext(null)
export const NavigationContext=createContext(null)
export const PracticeContext=createContext(null)
export const useCatalog=()=>useContext(CatalogContext)
export const useJournalState=()=>useContext(JournalContext)
export const useNavigation=()=>useContext(NavigationContext)
export const usePracticeState=()=>useContext(PracticeContext)

// Keep event handlers stable while dispatching against the current draft.
// All callers supply a fixed set of action names.
export function useActions(actions){
  const current=useRef(actions)
  current.current=actions
  return useMemo(()=>Object.fromEntries(Object.keys(current.current).map(name=>[
    name,(...args)=>current.current[name](...args)
  ])),[])
}

export function LabProviders({scopes,children}){
  return <CatalogContext.Provider value={scopes.catalog}>
    <JournalContext.Provider value={scopes.journal}>
      <NavigationContext.Provider value={scopes.navigation}>
        <PracticeContext.Provider value={scopes.practice}>
          {children}
        </PracticeContext.Provider>
      </NavigationContext.Provider>
    </JournalContext.Provider>
  </CatalogContext.Provider>
}
