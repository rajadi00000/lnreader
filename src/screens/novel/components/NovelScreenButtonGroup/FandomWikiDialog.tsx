import { useState } from 'react';
import { HelperText, TextInput } from 'react-native-paper';
import { Dialog } from '@components';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import { isFandomUrl } from '@services/fandom';

interface FandomWikiDialogProps {
  fandomUrl?: string;
  onDismiss: () => void;
  onSave: (url: string | undefined) => void;
  onSearch: () => void;
}

const FandomWikiDialog = ({
  fandomUrl,
  onDismiss,
  onSave,
  onSearch,
}: FandomWikiDialogProps) => {
  const theme = useTheme();
  const [url, setUrl] = useState(fandomUrl ?? '');
  const [invalid, setInvalid] = useState(false);

  const save = () => {
    const trimmed = url.trim();
    if (trimmed && !isFandomUrl(trimmed)) {
      setInvalid(true);
      return;
    }
    onSave(trimmed || undefined);
  };

  return (
    <Dialog.Root visible onDismiss={onDismiss}>
      <Dialog.Title>{getString('novelScreen.fandom.title')}</Dialog.Title>
      <Dialog.Content>
        <Dialog.Description>
          {getString('novelScreen.fandom.description')}
        </Dialog.Description>
        <TextInput
          value={url}
          onChangeText={text => {
            setUrl(text);
            setInvalid(false);
          }}
          mode="outlined"
          placeholder="https://example.fandom.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          error={invalid}
          theme={{
            colors: {
              primary: theme.primary,
              placeholder: theme.outline,
              text: theme.onSurface,
              background: 'transparent',
            },
          }}
          underlineColor={theme.outline}
        />
        {invalid ? (
          <HelperText type="error">
            {getString('novelScreen.fandom.invalidUrl')}
          </HelperText>
        ) : null}
      </Dialog.Content>
      <Dialog.Actions>
        <Dialog.Action title={getString('common.search')} onPress={onSearch} />
        <Dialog.Action title={getString('common.cancel')} onPress={onDismiss} />
        <Dialog.Action title={getString('common.save')} onPress={save} />
      </Dialog.Actions>
    </Dialog.Root>
  );
};

export default FandomWikiDialog;
