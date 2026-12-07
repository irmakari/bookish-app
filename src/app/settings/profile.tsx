import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, BackButton, Button, Icon, PageHeader, Screen, showToast, TextField } from '@/components/ui';
import { isUsernameAvailable } from '@/features/auth/authApi';
import { handleProblem, saveProfile, useProfile } from '@/features/profile/profileStore';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

export default function EditProfileScreen() {
  const profile = useProfile();
  const s = t().editProfile;
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [city, setCity] = useState(profile.city);
  const [avatar, setAvatar] = useState(profile.avatarUri);
  const [saving, setSaving] = useState(false);

  const nameProblem = !name.trim() ? s.nameMissing : null;
  const handleIssue = handle === profile.handle ? null : handleProblem(handle);
  const changed =
    name !== profile.name ||
    handle !== profile.handle ||
    bio !== profile.bio ||
    city !== profile.city ||
    avatar !== profile.avatarUri;
  const valid = !nameProblem && !handleIssue;

  // Leaving with unsaved changes asks first, the edge swipe included.
  const allowLeave = useConfirmLeave(changed, {
    title: t().confirm.leaveTitle,
    message: t().confirm.leaveMessage,
    confirmLabel: t().confirm.leave,
  });

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!result.canceled && result.assets[0]) setAvatar(result.assets[0].uri);
  };

  const save = async () => {
    if (!valid || saving) return;
    if (hasBlockedWord(name, handle, bio, city)) return showToast(t().common.notAllowed);
    setSaving(true);
    // A new handle must still be free on the server.
    if (handle !== profile.handle && (await isUsernameAvailable(handle)) === false) {
      setSaving(false);
      showToast(s.handleTaken(handle));
      return;
    }
    const problem = await saveProfile({ name: name.trim(), handle, bio: bio.trim(), city: city.trim(), avatarUri: avatar });
    setSaving(false);
    // Not saved: the page stays open with the edits, so nothing is lost.
    if (problem) return showToast(problem);
    successFeedback();
    showToast(s.saved);
    allowLeave();
    goBack('/profile');
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.title} title={s.title} />

      <View style={styles.avatarBlock}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.changePhoto} onPress={pick}>
          <Avatar uri={avatar} name={name || profile.name} size={96} />
          <View style={styles.camera}>
            <Icon name="camera" size={16} color="textOnAccent" />
          </View>
        </Pressable>
        <View style={styles.avatarActions}>
          <Button variant="quiet" label={s.pickPhoto} onPress={pick} />
          {avatar ? <Button variant="quiet" label={t().common.remove} onPress={() => setAvatar(undefined)} /> : null}
        </View>
      </View>

      <TextField label={s.name} value={name} onChangeText={setName} maxLength={40} error={!!nameProblem} hint={nameProblem ?? undefined} />
      <TextField
        label={s.handle}
        value={handle}
        onChangeText={(text) => setHandle(text.toLocaleLowerCase('tr-TR').replace(/\s/g, ''))}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        error={!!handleIssue}
        hint={handleIssue ?? `bookish.app/@${handle || '…'}`}
      />
      <TextField
        label={s.bio}
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={160}
        placeholder={s.bioPlaceholder}
        hint={`${bio.length}/160`}
      />
      <TextField label={s.city} value={city} onChangeText={setCity} maxLength={40} />

      <Button label={t().common.save} loading={saving} disabled={!changed || !valid || saving} onPress={save} />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  title: {
    marginTop: -spacing.md,
  },
  avatarBlock: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    borderWidth: 3,
    borderColor: colors.background,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarActions: {
    flexDirection: 'row',
  },
}));
