import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text as NativeText,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const colors = {
  ink: '#10292A',
  muted: '#4A6263',
  teal: '#0B5D5E',
  tealDark: '#084849',
  tealSoft: '#9CC4C2',
  pale: '#E8F1F0',
  yellow: '#FFD23F',
  wood: '#E3B778',
  line: '#6D8685',
  divider: '#D5E1E0',
  white: '#FFFFFF',
  red: '#B3203A',
  warningText: '#5C3B00',
  warning: '#FFEBA8',
};

const fonts = { regular: 'Rubik_400Regular', medium: 'Rubik_500Medium', bold: 'Rubik_700Bold' };

type Props = TextProps & { weight?: keyof typeof fonts; size?: number; color?: string };

export function Text({ weight = 'regular', size = 16, color = colors.ink, style, ...props }: Props) {
  return (
    <NativeText {...props} style={[{ fontFamily: fonts[weight], fontSize: size, color }, style]} />
  );
}

// Rubik has no peso sign, so large amounts draw it smaller in the phone's own font.
const pesoFont = Platform.select({ android: 'sans-serif', default: 'System' });

/** A large amount of money, like "₱67". */
export function Amount({ children, size, color = colors.ink }: { children: string; size: number; color?: string }) {
  const [sign, digits] = children.split('₱');
  return (
    <Text weight="bold" size={size} color={color} accessibilityLabel={children}>
      {sign}
      <NativeText style={{ fontFamily: pesoFont, fontWeight: '700', fontSize: size * 0.65 }}>₱</NativeText>
      {digits}
    </Text>
  );
}

const icons = {
  sell: { ios: 'storefront', android: 'storefront', web: 'storefront' },
  products: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
  utang: { ios: 'doc.text', android: 'receipt_long', web: 'receipt_long' },
  reports: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
  scan: { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  clear: { ios: 'xmark', android: 'close', web: 'close' },
} satisfies Record<string, SymbolViewProps['name']>;

type IconProps = { name: keyof typeof icons; color?: SymbolViewProps['tintColor'] };

export function Icon({ name, color = colors.white }: IconProps) {
  return <SymbolView name={icons[name]} tintColor={color} size={24} />;
}

/** A Pressable that ignores a second tap right after the first, so nothing is saved twice. */
export function Tap({ onPress, ...props }: Omit<PressableProps, 'onPress'> & { onPress: () => void }) {
  const last = useRef(0);
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={() => {
        const now = Date.now();
        if (now - last.current < 600) return;
        last.current = now;
        onPress();
      }}
    />
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  /** Yellow is for the one main step on a screen. */
  look?: 'yellow' | 'outline' | 'dark';
  label?: string;
};

export function Button({ title, onPress, look = 'yellow', label }: ButtonProps) {
  return (
    <Tap
      accessibilityLabel={label ?? title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        look === 'outline' && styles.buttonOutline,
        look === 'dark' && styles.buttonDark,
        pressed && styles.pressed,
      ]}>
      <Text weight="bold" size={17} color={{ yellow: colors.ink, outline: colors.teal, dark: colors.white }[look]}>
        {title}
      </Text>
    </Tap>
  );
}

type HeaderProps = { title: string; back?: boolean; right?: ReactNode; children?: ReactNode };

export function Header({ title, back, right, children }: HeaderProps) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top + 10 }]}>
      <View style={styles.headerRow}>
        {back && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={styles.back}>
            <Icon name="back" />
          </Pressable>
        )}
        <Text accessibilityRole="header" weight="bold" size={26} color={colors.white} style={styles.fill}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export function HeaderAmount({ label, amount }: { label: string; amount: string }) {
  return (
    <View style={styles.amount}>
      <Text size={17} color={colors.white} style={styles.fill}>
        {label}
      </Text>
      <Amount size={44} color={colors.white}>
        {amount}
      </Amount>
    </View>
  );
}

/** The search box and price check button shared by Sell and Products. */
export function SearchBar({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  return (
    <View style={styles.search}>
      <View style={styles.searchBox}>
        <Icon name="search" color={colors.muted} />
        <TextInput
          accessibilityLabel="Search products"
          placeholder="Name or barcode"
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={onChangeText}
          autoCorrect={false}
          style={styles.searchInput}
        />
        {value !== '' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => onChangeText('')}
            style={styles.clear}>
            <Icon name="clear" color={colors.muted} />
          </Pressable>
        )}
      </View>
      <Tap accessibilityLabel="Check a price" onPress={() => router.push('/scan')} style={styles.scan}>
        <Icon name="scan" />
      </Tap>
    </View>
  );
}

type FormScreenProps = {
  title: string;
  header?: ReactNode;
  /** Stays on screen below the form, above the keyboard. */
  footer?: ReactNode;
  children: ReactNode;
};

export function FormScreen({ title, header, footer, children }: FormScreenProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <Header title={title} back>
        {header}
      </Header>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.fill}
        contentContainerStyle={[styles.form, { paddingBottom: footer ? 24 : bottom + 24 }]}>
        {children}
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: bottom + 14 }]}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string };

export function Field({ label, error, ...props }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text weight="medium" size={15}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={error ? `${label}. ${error}` : label}
        placeholderTextColor={colors.muted}
        style={[styles.input, error && styles.inputError]}
        {...props}
      />
      {error && (
        <Text accessibilityLiveRegion="polite" size={14} color={colors.red}>
          {error}
        </Text>
      )}
    </View>
  );
}

/** A row of choices where one is selected. */
export function Choices<T>({ options, value, onChange, large }: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
  /** Two big buttons per row. */
  large?: boolean;
}) {
  return (
    <View style={styles.choices}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.choice, large && styles.choiceLarge, selected && styles.choiceSelected]}>
            <Text weight="bold" size={large ? 20 : 16} color={selected ? colors.white : colors.teal}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const packColors = ['#8A3B1E', '#2559A8', '#B3431C', '#1B7040', '#B3203A', '#6B3FA0'];

type SachetProps = { id: number; name: string; size: number; photo: string | null };

/** A product photo, or a sachet with the product's first two letters if there is none. */
export function Sachet({ id, name, size, photo }: SachetProps) {
  return (
    <View
      accessible={false}
      style={[
        styles.sachet,
        { width: size, height: size * 1.25, backgroundColor: packColors[id % packColors.length] },
      ]}>
      <View style={styles.seal} />
      <Text weight="bold" size={size * 0.42} color={colors.white} allowFontScaling={false}>
        {name.slice(0, 2)}
      </Text>
      <View style={styles.seal} />
      {photo && <Image source={photo} contentFit="cover" style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  header: { backgroundColor: colors.teal, paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 },
  back: { width: 48, height: 48, marginLeft: -14, alignItems: 'center', justifyContent: 'center' },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  search: { flexDirection: 'row', gap: 10 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingLeft: 14,
    borderRadius: 12,
    backgroundColor: colors.white,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 50,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
  },
  clear: { width: 48, height: 50, alignItems: 'center', justifyContent: 'center' },
  scan: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tealDark,
  },
  form: { padding: 20, gap: 16 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 10,
    borderTopWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.white,
  },
  field: { gap: 6 },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: colors.white,
  },
  inputError: { borderColor: colors.red, borderWidth: 2 },
  button: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.yellow,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOutline: { backgroundColor: colors.white, borderColor: colors.teal },
  buttonDark: { backgroundColor: colors.tealDark, borderColor: colors.tealDark },
  pressed: { opacity: 0.7 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLarge: { flexBasis: '45%', minHeight: 62 },
  choiceSelected: { backgroundColor: colors.teal },
  sachet: {
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    overflow: 'hidden',
  },
  seal: { width: '100%', height: 2, backgroundColor: '#FFFFFF80' },
});
