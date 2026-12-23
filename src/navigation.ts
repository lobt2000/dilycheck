export type RootTabParamList = {
  Check: undefined;
  People: undefined;
  Summary: undefined;
};

export type RootStackParamList = {
  Home: undefined;
  Split: undefined;
  Scan: undefined;
  Lookup: { payload: string };
  History: { from: 'home' | 'split' };
  Trip: { splitIds: number[] };
};

export function enterSplitWorkspace(navigation: {
  reset: (state: { index: number; routes: { name: 'Home' | 'Split' }[] }) => void;
}) {
  navigation.reset({
    index: 1,
    routes: [{ name: 'Home' }, { name: 'Split' }],
  });
}
