import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigators/types';

export type FandomWikiParamList = {
  FandomWikiScreen: {
    url: string;
    title?: string;
  };
  WikiImageViewer: {
    imageSetId: number;
    index: number;
  };
  FandomSavedPages: undefined;
};

export type FandomWikiScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'FandomWikiScreen'
>;
export type WikiImageViewerProps = NativeStackScreenProps<
  RootStackParamList,
  'WikiImageViewer'
>;
export type FandomSavedPagesProps = NativeStackScreenProps<
  RootStackParamList,
  'FandomSavedPages'
>;
