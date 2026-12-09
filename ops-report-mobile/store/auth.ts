import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = '@ops_report_token';
const USER_KEY = '@ops_report_user';
const PASSWORD = 'admin123';

export type User = {
  name: string;
  email: string;
  role: string;
};

export const auth = {
  async login(password: string): Promise<User | null> {
    if (password !== PASSWORD) return null;
    const user: User = {
      name: 'Admin',
      email: 'admin@sisops-bsi.site',
      role: 'administrator',
    };
    await AsyncStorage.setItem(TOKEN_KEY, '1');
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    return user;
  },

  async getUser(): Promise<User | null> {
    try {
      const raw = await AsyncStorage.getItem(USER_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  },

  async isAuthenticated(): Promise<boolean> {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    return token === '1';
  },

  async logout(): Promise<void> {
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(USER_KEY);
  },
};
