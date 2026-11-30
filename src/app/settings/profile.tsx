import * as ImagePicker from 'expo-image-picker';
import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, BackButton, Button, confirm, Icon, Screen, showToast, Text, TextField } from '@/components/ui';
import { handleProblem, updateProfile, useProfile } from '@/features/profile/profileStore';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

export default function EditProfileScreen() {
  const profile = useProfile();
  const navigation = useNavigation();
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [city, setCity] = useState(profile.city);
  const [avatar, setAvatar] = useState(profile.avatarUri);

  const nameProblem = !name.trim() ? 'Bir isim yaz' : null;
  const handleIssue = handle === profile.handle ? null : handleProblem(handle);
  const changed =
    name !== profile.name ||
    handle !== profile.handle ||
    bio !== profile.bio ||
    city !== profile.city ||
    avatar !== profile.avatarUri;
  const valid = !nameProblem && !handleIssue;

  // Leaving with unsaved changes asks first.
  useEffect(() => {
    return navigation.addListener('beforeRemove', (event) => {
      if (!changed) return;
      event.preventDefault();
      confirm('Değişiklikler kaydedilmedi', 'Çıkarsan yaptığın değişiklikler kaybolur.', 'Çık').then((leave) => {
        if (leave) navigation.dispatch(event.data.action);
      });
    });
  }, [navigation, changed]);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!result.canceled && result.assets[0]) setAvatar(result.assets[0].uri);
  };

  const save = () => {
    if (!valid) return;
    updateProfile({ name: name.trim(), handle, bio: bio.trim(), city: city.trim(), avatarUri: avatar });
    successFeedback();
    showToast('Profilin güncellendi');
    // The profile now matches, so leaving no longer asks.
    setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/profile')), 0);
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <Text variant="title" style={styles.title}>
        Profili düzenle
      </Text>

      <View style={styles.avatarBlock}>
        <Pressable accessibilityRole="button" accessibilityLabel="Profil fotoğrafını değiştir" onPress={pick}>
          <Avatar uri={avatar} name={name || profile.name} size={96} />
          <View style={styles.camera}>
            <Icon name="camera" size={16} color="textOnAccent" />
          </View>
        </Pressable>
        <View style={styles.avatarActions}>
          <Button variant="quiet" label="Fotoğraf seç" onPress={pick} />
          {avatar ? <Button variant="quiet" label="Kaldır" onPress={() => setAvatar(undefined)} /> : null}
        </View>
      </View>

      <TextField label="İsim" value={name} onChangeText={setName} maxLength={40} error={!!nameProblem} hint={nameProblem ?? undefined} />
      <TextField
        label="Kullanıcı adı"
        value={handle}
        onChangeText={(text) => setHandle(text.toLocaleLowerCase('tr-TR').replace(/\s/g, ''))}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        error={!!handleIssue}
        hint={handleIssue ?? `bookish.app/@${handle || '…'}`}
      />
      <TextField
        label="Hakkında"
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={160}
        placeholder="Nasıl bir okursun?"
        hint={`${bio.length}/160`}
      />
      <TextField label="Şehir" value={city} onChangeText={setCity} maxLength={40} hint="Keşfet’teki şehir listesi buna göre gelir" />

      <Button label="Kaydet" disabled={!changed || !valid} onPress={save} />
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
