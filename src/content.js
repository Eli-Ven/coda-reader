import { mountReader } from "./reader.js";
mountReader(async (message) => {
  const response = await chrome.runtime.sendMessage(message);
  if (response?.error || !response?.value)
    throw Error(response?.error ?? "Reading service unavailable.");
  return response.value;
});
