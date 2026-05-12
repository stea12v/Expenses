
export type CurrencyCode = 'USD' | 'EUR' | 'TRY' | 'SYP' | 'EGP';

export interface ExchangeRates {
  [key: string]: number;
}

const BASE_URL = 'https://open.er-api.com/v6/latest/USD';

export const fetchExchangeRates = async (): Promise<ExchangeRates | null> => {
  try {
    const response = await fetch(BASE_URL);
    if (!response.ok) throw new Error('Failed to fetch exchange rates');
    const data = await response.json();
    
    if (data && data.rates) {
      const rates: ExchangeRates = {
        USD: 1,
        EUR: data.rates.EUR,
        TRY: data.rates.TRY,
        SYP: data.rates.SYP || 13000, // Fallback for SYP if not in API
        EGP: data.rates.EGP,
      };
      
      // Save to cache for offline use (optional, but keeping for performance)
      try {
        localStorage.setItem('cachedExchangeRates', JSON.stringify(rates));
        localStorage.setItem('lastExchangeRatesUpdate', new Date().toISOString());
      } catch (e) {
        console.warn('Failed to cache exchange rates locally', e);
      }
      
      return rates;
    }
    return null;
  } catch (error) {
    console.error('Error fetching exchange rates:', error);
    // Try to get from cache
    const cached = localStorage.getItem('cachedExchangeRates');
    if (cached) {
      return JSON.parse(cached);
    }
    return null;
  }
};

export const getCachedRates = (): ExchangeRates | null => {
  const cached = localStorage.getItem('cachedExchangeRates');
  return cached ? JSON.parse(cached) : null;
};

export const formatCurrency = (amount: number, currency: CurrencyCode, language: string = 'en'): string => {
  const options: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: (currency === 'USD' || currency === 'EUR') ? 2 : 0,
    maximumFractionDigits: (currency === 'USD' || currency === 'EUR') ? 2 : 0,
  };

  try {
    return new Intl.NumberFormat(language === 'ar' ? 'ar-SA' : 'en-US', options).format(amount);
  } catch (e) {
    // Fallback formatting
    return `${amount.toFixed(2)} ${currency}`;
  }
};

export const convertToUSD = (amount: number, fromCurrency: CurrencyCode, rates: ExchangeRates): number => {
  if (fromCurrency === 'USD') return amount;
  const rate = rates[fromCurrency];
  if (!rate) return amount;
  return amount / rate;
};

export const convertFromUSD = (amountUSD: number, toCurrency: CurrencyCode, rates: ExchangeRates): number => {
  if (toCurrency === 'USD') return amountUSD;
  const rate = rates[toCurrency];
  if (!rate) return amountUSD;
  return amountUSD * rate;
};
