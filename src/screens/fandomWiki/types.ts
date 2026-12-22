import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigators/types';
import type { FandomImage } from './fandomApi';

export type FandomWikiParamList = {
  FandomWikiScreen: {
    url: string;
    title?: string;
  };
  WikiImageViewer: {
    images: FandomImage[];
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
