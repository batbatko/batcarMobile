import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState, createContext, useContext, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, FlatList, Image, ActivityIndicator, Alert, Switch, ScrollView, KeyboardAvoidingView, Platform, AppState, Linking } from 'react-native';
import { NavigationContainer, DarkTheme, useFocusEffect } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Picker } from '@react-native-picker/picker';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './src/supabase';

const Auth = createContext(null);
const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const yellow = '#f5c344';
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, primary: yellow, background: '#141820', card: '#202630' } };
const emptyCar = { brand: '', model: '', year: '', price: '', mileage: '', fuel: 'Petrol', transmission: 'Manual', negotiable: false, description: '', phone: '', image_url: null };
const money = value => `€${Number(value).toLocaleString()}`;
function Button({ title, onPress, disabled, secondary }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && { opacity: 0.5 }]}><Text style={[styles.buttonText, secondary && { color: yellow }]}>{title}</Text></Pressable>;
}
function Field({ label, ...props }) {
  return <View style={{ marginBottom: 12 }}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#9ba3af" style={styles.input} {...props} /></View>;
}
function Form({ children }) {
  return <SafeAreaView style={styles.page} edges={['left', 'right', 'bottom']}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{children}</ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
function AuthScreen({ navigation, register = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit() {
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password is required and must have at least 6 characters.');
    if (register && confirm !== password) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const credentials = { email: email.trim(), password };
      const result = register ? await supabase.auth.signUp(credentials) : await supabase.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (register && !result.data.session) { Alert.alert('Check your email', 'Confirm your account before logging in.'); navigation.navigate('Login'); }
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <Form><Text style={styles.logo}>Bat<Text style={{ color: yellow }}>Car</Text></Text><Text style={styles.heading}>{register ? 'Create account' : 'Welcome back'}</Text><Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" /><Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />{register && <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry />}{!!error && <Text style={styles.error}>{error}</Text>}<Button title={busy ? 'Please wait...' : register ? 'Register' : 'Login'} disabled={busy} onPress={submit} /><Button secondary title={register ? 'Back to login' : 'Create an account'} onPress={() => navigation.navigate(register ? 'Login' : 'Register')} /></Form>;
}

function CarCard({ car, onPress }) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [car.image_url]);

  return (
    <Pressable onPress={onPress} style={styles.card}>
      {car.image_url && !imageError ? (
        <Image
          source={{ uri: car.image_url }}
          style={styles.photo}
          onError={() => setImageError(true)}
        />
      ) : (
        <View style={[styles.photo, styles.center]}>
          <Text style={styles.muted}>No photo available</Text>
        </View>
      )}

      <View style={styles.carCardContent}>
        <Text style={styles.carTitle}>
          {car.brand} {car.model}
        </Text>

        <Text style={styles.price}>
          {money(car.price)}
        </Text>

        <View style={styles.carSpecs}>
          <Text style={styles.specItem}>
            Year: {car.year}
          </Text>

          <Text style={styles.specItem}>
            {Number(car.mileage).toLocaleString()} km
          </Text>

          <Text style={styles.specItem}>
            {car.fuel}
          </Text>

          <Text style={styles.specItem}>
            {car.transmission}
          </Text>
        </View>

        {car.negotiable && (
          <Text style={styles.negotiableText}>
            Negotiable price
          </Text>
        )}

        <View style={styles.cardFooter}>
          <Text style={styles.label}>View details</Text>
          <Text style={styles.arrowText}>›</Text>
        </View>
      </View>
    </Pressable>
  );
}

function CarList({ navigation, mode = 'catalog' }) {
  const session = useContext(Auth);
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [fuel, setFuel] = useState('All');
  //add new filter states
  const [transmission, setTransmission] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [minYear, setMinYear] = useState('');
  const [sortBy, setSortBy] = useState('Newest');
  const [showFilters, setShowFilters] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try {
      let query = supabase.from('cars').select('*').order('created_at', { ascending: false });
      if (mode === 'mine') query = query.eq('owner_id', session.user.id);
      if (mode === 'home') query = query.limit(10);
      if (mode === 'favourites') {
        const result = await supabase.from('favourites').select('car_id').eq('user_id', session.user.id);
        if (result.error) throw result.error;
        if (!result.data.length) { setCars([]); return; }
        query = query.in('id', result.data.map(item => item.car_id));
      }
      const { data, error } = await query;
      if (error) throw error;
      setCars(data);
    } catch (e) { setError(e.message); } finally { setLoading(false); setRefreshing(false); }
  }, [mode, session.user.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  //old const filtered = cars.filter(car => `${car.brand} ${car.model}`.toLowerCase().includes(search.toLowerCase()) && (fuel === 'All' || car.fuel === fuel));
  function resetFilters() { // filtering logic new
    setSearch('');
    setFuel('All');
    setTransmission('All');
    setMaxPrice('');
    setMinYear('');
    setSortBy('Newest');
  }

  const filtered = cars.filter(car => {
    const carName = `${car.brand} ${car.model}`.toLowerCase();
    const searchText = search.trim().toLowerCase();

    const matchesSearch = carName.includes(searchText);
    const matchesFuel = fuel === 'All' || car.fuel === fuel;
    const matchesTransmission =
      transmission === 'All' || car.transmission === transmission;

    const matchesPrice =
      maxPrice.trim() === '' || Number(car.price) <= Number(maxPrice);

    const matchesYear =
      minYear.trim() === '' || Number(car.year) >= Number(minYear);

    return matchesSearch &&
      matchesFuel &&
      matchesTransmission &&
      matchesPrice &&
      matchesYear;
  });

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'Price: Low to High':
        return Number(a.price) - Number(b.price);

      case 'Price: High to Low':
        return Number(b.price) - Number(a.price);

      case 'Year: Newest First':
        return Number(b.year) - Number(a.year);

      case 'Year: Oldest First':
        return Number(a.year) - Number(b.year);

      default:
        return new Date(b.created_at) - new Date(a.created_at);
    }
  });
  if (loading) return <ActivityIndicator style={styles.page} color={yellow} />;
  //old interface return <View style={styles.page}><FlatList contentContainerStyle={styles.content} data={filtered} keyExtractor={item => item.id} refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} ListHeaderComponent={<View><Text style={styles.heading}>{mode === 'home' ? 'Latest vehicles' : mode === 'mine' ? 'My listings' : mode === 'favourites' ? 'Saved vehicles' : 'Find your next car'}</Text>{mode === 'catalog' && <><Field label="Search" value={search} onChangeText={setSearch} placeholder="Brand or model" /><Choice value={fuel} onChange={setFuel} options={['All', 'Petrol', 'Diesel', 'Hybrid', 'Electric']} /></>}{!!error && <><Text style={styles.error}>{error}</Text><Button title="Retry" onPress={load} /></>}</View>} ListEmptyComponent={!error && <Text style={styles.muted}>No vehicles found.</Text>} renderItem={({ item }) => <CarCard car={item} onPress={() => navigation.navigate('Details', { id: item.id })} />} /></View>;

  return (
    <View style={styles.page}>
      <FlatList
        contentContainerStyle={styles.content}
        data={filtered}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
        ListHeaderComponent={
          <View>
            <Text style={styles.heading}>
              {mode === 'home'
                ? 'Latest vehicles'
                : mode === 'mine'
                  ? 'My listings'
                  : mode === 'favourites'
                    ? 'Saved vehicles'
                    : 'Find your next car'}
            </Text>

            {mode === 'catalog' && (
              <>
                <Field
                  label="Search"
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Brand or model"
                />

                <Button
                  secondary
                  title={showFilters ? 'Hide filters' : 'Show filters'}
                  onPress={() => setShowFilters(!showFilters)}
                />

                {showFilters && (
                  <View style={styles.filterPanel}>
                    <Text style={styles.label}>Fuel type</Text>
                    <Choice
                      value={fuel}
                      onChange={setFuel}
                      options={[
                        'All',
                        'Petrol',
                        'Diesel',
                        'Hybrid',
                        'Electric'
                      ]}
                    />

                    <Text style={styles.label}>Transmission</Text>
                    <Choice
                      value={transmission}
                      onChange={setTransmission}
                      options={['All', 'Manual', 'Automatic']}
                    />

                    <Field
                      label="Maximum price (€)"
                      value={maxPrice}
                      onChangeText={value =>
                        setMaxPrice(value.replace(/[^0-9]/g, ''))
                      }
                      keyboardType="numeric"
                      placeholder="Any price"
                    />

                    <Field
                      label="Minimum year"
                      value={minYear}
                      onChangeText={value =>
                        setMinYear(value.replace(/[^0-9]/g, ''))
                      }
                      keyboardType="numeric"
                      maxLength={4}
                      placeholder="Any year"
                    />

                    <Text style={styles.label}>Sort by</Text>
                    <Choice
                      value={sortBy}
                      onChange={setSortBy}
                      options={[
                        'Newest',
                        'Price: Low to High',
                        'Price: High to Low',
                        'Year: Newest First',
                        'Year: Oldest First'
                      ]}
                    />

                    <Button
                      secondary
                      title="Reset filters"
                      onPress={resetFilters}
                    />
                  </View>
                )}

                <Text style={styles.resultCount}>
                  {filtered.length} {filtered.length === 1
                    ? 'vehicle'
                    : 'vehicles'} found
                </Text>
              </>
            )}

            {!!error && (
              <>
                <Text style={styles.error}>{error}</Text>
                <Button title="Retry" onPress={load} />
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          !error && (
            <View style={styles.emptyState}>
              <Text style={styles.muted}>
                {mode === 'catalog'
                  ? 'No vehicles match your search.'
                  : 'No vehicles found.'}
              </Text>

              {mode === 'catalog' && (
                <Button
                  secondary
                  title="Clear search and filters"
                  onPress={resetFilters}
                />
              )}
            </View>
          )
        }
        renderItem={({ item }) => (
          <CarCard
            car={item}
            onPress={() =>
              navigation.navigate('Details', { id: item.id })
            }
          />
        )}
      />
    </View>
  );

}
function Choice({ value, onChange, options }) {
  return <View style={styles.input}><Picker selectedValue={value} onValueChange={onChange} style={{ color: '#fff' }} dropdownIconColor={yellow}>{options.map(option => <Picker.Item key={option} label={option} value={option} />)}</Picker></View>;
}
function Details({ route, navigation }) {
  const { id } = route.params;
  const session = useContext(Auth);
  const [car, setCar] = useState(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try {
      const result = await supabase.from('cars').select('*').eq('id', id).single();
      if (result.error) throw result.error;
      setCar(result.data);
      const favourite = await supabase.from('favourites').select('car_id').eq('user_id', session.user.id).eq('car_id', id).maybeSingle();
      if (favourite.error) throw favourite.error;
      setSaved(!!favourite.data);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [id, session.user.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function toggleSaved() {
    setBusy(true);
    try {
      const result = saved ? await supabase.from('favourites').delete().eq('user_id', session.user.id).eq('car_id', id) : await supabase.from('favourites').insert({ user_id: session.user.id, car_id: id });
      if (result.error) throw result.error;
      setSaved(!saved);
    } catch (e) { Alert.alert('Error', e.message); } finally { setBusy(false); }
  }
  function remove() {
    Alert.alert('Delete listing?', 'This cannot be undone.', [{ text: 'Cancel' }, {
      text: 'Delete', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { const { error } = await supabase.from('cars').delete().eq('id', id).eq('owner_id', session.user.id); if (error) throw error; navigation.goBack(); } catch (e) { Alert.alert('Error', e.message); } finally { setBusy(false); }
      }
    }]);
  }
  if (loading) return <ActivityIndicator style={styles.page} color={yellow} />;
  if (error || !car) return <Form><Text style={styles.error}>{error || 'Listing unavailable'}</Text><Button title="Retry" onPress={load} /></Form>;
  return <Form>{car.image_url && <Image source={{ uri: car.image_url }} style={styles.photo} />}<Text style={styles.heading}>{car.brand} {car.model}</Text><Text style={styles.price}>{money(car.price)} {car.negotiable ? '· Negotiable' : ''}</Text><Text style={styles.label}>{car.year} · {car.mileage} km · {car.fuel} · {car.transmission}</Text><Text style={styles.heading}>Description</Text><Text style={styles.label}>{car.description}</Text><Button title={`Call ${car.phone}`} onPress={() => Linking.openURL(`tel:${car.phone}`).catch(() => Alert.alert('Unable to open phone app'))} /><Button secondary disabled={busy} title={saved ? 'Remove favourite' : 'Save favourite'} onPress={toggleSaved} />{car.owner_id === session.user.id && <><Button secondary title="Edit listing" onPress={() => navigation.navigate('Edit', { id })} /><Button secondary disabled={busy} title="Delete listing" onPress={remove} /></>}</Form>;
}
function CarForm({ route, navigation, editing = false }) {
  const session = useContext(Auth);
  const [car, setCar] = useState(emptyCar);
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState(false);
  const id = route.params?.id;
  useEffect(() => {
    if (!editing) return;
    async function load() {
      try { const { data, error } = await supabase.from('cars').select('*').eq('id', id).eq('owner_id', session.user.id).single(); if (error) throw error; setCar({ ...data, year: String(data.year), price: String(data.price), mileage: String(data.mileage) }); }
      catch (e) { setError(e.message); setFailed(true); } finally { setLoading(false); }
    }
    load();
  }, [editing, id, session.user.id]);
  function change(key, value) { //new function to handle input changes and reset error
    setCar(old => ({ ...old, [key]: value }));
    setError('');
  }
  async function choose(camera) {
    try {
      const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return Alert.alert('Permission needed', 'Allow access to select a vehicle photo.');
      const options = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [4, 3], base64: true };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) setPhoto(result.assets[0]);
    } catch (e) { Alert.alert('Photo error', e.message); }
  }

  async function save() {
    if (busy) return;

    setError('');

    const brand = car.brand.trim();
    const model = car.model.trim();
    const year = Number(car.year);
    const price = Number(car.price);
    const mileage = Number(car.mileage);
    const description = car.description.trim();
    const phone = car.phone.trim();
    const currentYear = new Date().getFullYear();

    if (brand.length < 2 || brand.length > 40) {
      return setError('Brand must contain between 2 and 40 characters.');
    }

    if (model.length < 1 || model.length > 50) {
      return setError('Enter a valid model (maximum 50 characters).');
    }

    if (!/^\d{4}$/.test(car.year) ||
      year < 1900 || year > currentYear + 1) {
      return setError('Enter a valid manufacturing year.');
    }

    if (!/^\d+(\.\d{1,2})?$/.test(car.price.trim()) ||
      !Number.isFinite(price) || price <= 0 ||
      price > 10000000) {
      return setError('Price must be between €0.01 and €10,000,000.');
    }

    if (!/^\d+$/.test(car.mileage) ||
      mileage < 0 || mileage > 2000000) {
      return setError('Mileage must be between 0 and 2,000,000 km.');
    }

    if (description.length < 10 || description.length > 1000) {
      return setError('Description must contain between 10 and 1000 characters.');
    }

    const cleanPhone = phone.replace(/[\s()-]/g, '');

    if (!/^\+?\d{7,15}$/.test(cleanPhone)) {
      return setError('Enter a valid phone number.');
    }

    setBusy(true);

    let uploadedPath;
    try {
      let image_url = car.image_url;
      if (photo) {
        const binary = atob(photo.base64);
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0)).buffer;
        uploadedPath = `${session.user.id}/${Date.now()}.jpg`;
        const upload = await supabase.storage.from('car-photos').upload(uploadedPath, bytes, { contentType: 'image/jpeg' });
        if (upload.error) { uploadedPath = null; throw upload.error; }
        image_url = supabase.storage.from('car-photos').getPublicUrl(uploadedPath).data.publicUrl;
      }
      const { brand, model, year, price, mileage, fuel, transmission, negotiable, description, phone } = car;
      const values = { brand: brand.trim(), model: model.trim(), year: Number(year), price: Number(price), mileage: Number(mileage), fuel, transmission, negotiable, description: description.trim(), phone: phone.trim(), image_url, owner_id: session.user.id };
      const result = editing ? await supabase.from('cars').update(values).eq('id', id).eq('owner_id', session.user.id).select('id').single() : await supabase.from('cars').insert(values).select('id').single();
      if (result.error) throw result.error;
      if (editing) navigation.goBack(); else { setCar(emptyCar); setPhoto(null); navigation.navigate('Catalog', { screen: 'Details', params: { id: result.data.id } }); }
    } catch (e) { if (uploadedPath) await supabase.storage.from('car-photos').remove([uploadedPath]); setError(e.message); } finally { setBusy(false); }
  }
  if (loading) return <ActivityIndicator style={styles.page} color={yellow} />;
  if (failed) return <Form><Text style={styles.error}>{error}</Text></Form>;
  return <Form><Text style={styles.heading}>{editing ? 'Edit vehicle' : 'Publish a vehicle'}</Text>{(photo || car.image_url) && <Image source={{ uri: photo?.uri || car.image_url }} style={styles.photo} />}<Button secondary title="Take photo" onPress={() => choose(true)} /><Button secondary title="Choose from gallery" onPress={() => choose(false)} />{[['brand', 'Brand'], ['model', 'Model'], ['year', 'Year'], ['price', 'Price (€)'], ['mileage', 'Mileage (km)']].map(([key, label]) => <Field key={key} label={label} value={car[key]} onChangeText={value => change(key, value)} keyboardType={['year', 'price', 'mileage'].includes(key) ? 'numeric' : 'default'} />)}<Text style={styles.label}>Fuel</Text><Choice value={car.fuel} onChange={v => change('fuel', v)} options={['Petrol', 'Diesel', 'Hybrid', 'Electric']} /><Text style={styles.label}>Transmission</Text><Choice value={car.transmission} onChange={v => change('transmission', v)} options={['Manual', 'Automatic']} /><View style={styles.row}><Text style={styles.label}>Negotiable price</Text><Switch value={car.negotiable} onValueChange={v => change('negotiable', v)} trackColor={{ true: yellow }} /></View><Field label="Description" value={car.description} onChangeText={v => change('description', v)} multiline /><Field label="Phone" value={car.phone} onChangeText={v => change('phone', v)} keyboardType="phone-pad" />{!!error && <Text style={styles.error}>{error}</Text>}<Button disabled={busy} title={busy ? 'Saving...' : 'Save listing'} onPress={save} /></Form>;
}
function Profile({ navigation }) {
  const session = useContext(Auth);
  return <Form><Text style={styles.heading}>My profile</Text><Text style={styles.label}>{session.user.email}</Text><Button title="My listings" onPress={() => navigation.navigate('MyListings')} /><Button title="Favourites" onPress={() => navigation.navigate('Favourites')} /><Button secondary title="Logout" onPress={async () => { const { error } = await supabase.auth.signOut(); if (error) Alert.alert('Logout failed', error.message); }} /></Form>;
}
const Login = props => <AuthScreen {...props} />;
const Register = props => <AuthScreen {...props} register />;
const Home = props => <CarList {...props} mode="home" />;
const Catalog = props => <CarList {...props} />;
const Mine = props => <CarList {...props} mode="mine" />;
const Favourites = props => <CarList {...props} mode="favourites" />;
const Edit = props => <CarForm {...props} editing />;
function BrowseStack({ home = false }) {
  return <Stack.Navigator><Stack.Screen name={home ? 'Latest' : 'Vehicles'} component={home ? Home : Catalog} /><Stack.Screen name="Details" component={Details} /><Stack.Screen name="Edit" component={Edit} /></Stack.Navigator>;
}
const HomeStack = () => <BrowseStack home />;
const CatalogStack = () => <BrowseStack />;
function ProfileStack() {
  return <Stack.Navigator><Stack.Screen name="Account" component={Profile} /><Stack.Screen name="MyListings" component={Mine} /><Stack.Screen name="Favourites" component={Favourites} /><Stack.Screen name="Details" component={Details} /><Stack.Screen name="Edit" component={Edit} /></Stack.Navigator>;
}

function MainTabs() {
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: yellow,
        tabBarInactiveTintColor: '#aab2bf',

        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          switch (route.name) {
            case 'Home':
              iconName = focused ? 'home' : 'home-outline';
              break;

            case 'Catalog':
              iconName = focused ? 'car-sport' : 'car-sport-outline';
              break;

            case 'Add Car':
              iconName = focused ? 'add-circle' : 'add-circle-outline';
              break;

            case 'Profile':
              iconName = focused ? 'person' : 'person-outline';
              break;

            default:
              iconName = 'ellipse-outline';
          }

          return (
            <Ionicons
              name={iconName}
              size={size}
              color={color}
            />
          );
        },

        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '500',
        },
      })}
    >
      <Tabs.Screen name="Home" component={HomeStack} />

      <Tabs.Screen name="Catalog" component={CatalogStack} />

      <Tabs.Screen
        name="Add Car"
        component={CarForm}
        options={{ headerShown: true }}
      />

      <Tabs.Screen name="Profile" component={ProfileStack} />
    </Tabs.Navigator>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, current) => { setSession(current); setReady(true); });
    const listener = AppState.addEventListener('change', state => state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh());
    if (AppState.currentState === 'active') supabase.auth.startAutoRefresh();
    return () => { subscription.unsubscribe(); listener.remove(); supabase.auth.stopAutoRefresh(); };
  }, []);
  return <SafeAreaProvider><StatusBar style="light" />{!ready ? <ActivityIndicator style={styles.page} color={yellow} /> : <Auth.Provider value={session}><NavigationContainer theme={theme}>{session ? <MainTabs key={session.user.id} /> : <Stack.Navigator><Stack.Screen name="Login" component={Login} /><Stack.Screen name="Register" component={Register} /></Stack.Navigator>}</NavigationContainer></Auth.Provider>}</SafeAreaProvider>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#141820' },
  content: { padding: 18, paddingBottom: 36 },
  logo: { color: '#fff', fontSize: 44, fontWeight: 'bold', marginVertical: 24 },
  heading: { color: '#fff', fontSize: 23, fontWeight: '600', marginVertical: 12 },
  label: { color: '#e5e7eb', fontSize: 15, marginBottom: 6 },
  muted: { color: '#aab2bf', marginVertical: 5 },
  error: { color: '#ff9292', marginVertical: 10 },
  input: { backgroundColor: '#292e38', color: '#fff', borderRadius: 9, padding: 12, marginBottom: 5, minHeight: 48 },
  button: { backgroundColor: yellow, padding: 14, borderRadius: 9, alignItems: 'center', marginVertical: 6 },
  secondary: { backgroundColor: '#292e38' },
  buttonText: { color: '#141820', fontWeight: 'bold', fontSize: 16 },
  card: { backgroundColor: '#202630', borderRadius: 12, overflow: 'hidden', marginVertical: 9 },
  photo: { width: '100%', height: 210, backgroundColor: '#292e38', borderRadius: 8 },
  price: { color: yellow, fontSize: 24, fontWeight: 'bold', marginVertical: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 12 },
  filterPanel: { backgroundColor: '#202630', padding: 14, borderRadius: 12, marginTop: 10, marginBottom: 10 },

  resultCount: {
    color: '#aab2bf',
    fontSize: 14,
    marginTop: 12,
    marginBottom: 6,
  },

  emptyState: {
    padding: 20,
    alignItems: 'center',
    marginTop: 20,
  }, 
  carCardContent: {
  padding: 14,
},

carTitle: {
  color: '#ffffff',
  fontSize: 21,
  fontWeight: '600',
},

carSpecs: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  marginVertical: 8,
},

specItem: {
  width: '48%',
  backgroundColor: '#292e38',
  color: '#e5e7eb',
  padding: 10,
  borderRadius: 6,
  marginBottom: 8,
  fontSize: 13,
},

negotiableText: {
  color: yellow,
  fontSize: 13,
  marginBottom: 10,
},

cardFooter: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  borderTopWidth: 1,
  borderTopColor: '#353b45',
  paddingTop: 10,
},

arrowText: {
  color: yellow,
  fontSize: 26,
},
});
