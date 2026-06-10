import AsyncStorage from '@react-native-async-storage/async-storage';

export const setAsyncItem = async (key: string, value: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    console.error(`Error saving async item [${key}]:`, error);
  }
};

export const getAsyncItem = async (key: string): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.error(`Error reading async item [${key}]:`, error);
    return null;
  }
};

export const deleteAsyncItem = async (key: string): Promise<void> => {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.error(`Error deleting async item [${key}]:`, error);
  }
};
