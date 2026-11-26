# Compact Sidebar for WhatsApp Web

[English](#english) · [Türkçe](#türkçe)

## English

A Manifest V3 extension that gives WhatsApp Web a compact avatar sidebar and a vertical chat filter bar. It can hide the native navigation bar, shows local unread counts and lets you expand the list with the top-left button or **Alt+T** (**Option+T** on macOS). On very narrow windows it leaves the native layout in place.

### Screenshots

[Light theme demo](store/light.png) · [Dark theme demo](store/dark.png)

### Manual installation

1. Download and extract the source or release ZIP.
2. Open the browser's extension settings, for example `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Turn on Developer mode, choose **Load unpacked** and select the folder containing `manifest.json`.
4. Open or reload WhatsApp Web. The toolbar popup offers layout controls.

The target browsers are Chrome, Edge, Brave, Opera, Vivaldi, and Arc using Chromium MV3. The manifest requires Chrome 109 or later. The UI follows the browser's English or Turkish locale and falls back to English.

The extension makes zero network requests and collects no data. It uses the `storage` permission for local preferences and runs only on `https://web.whatsapp.com/*`. See [Privacy](PRIVACY.md) and the [MIT license](LICENSE).

## Türkçe

WhatsApp Web'e dar avatar şeridi ve dikey sohbet filtreleri ekleyen Manifest V3 eklentisi. Yerleşik gezinme çubuğunu gizleyebilir, okunmamış sohbet sayılarını gösterir ve sol üst düğmeyle ya da **Alt+T** (macOS'te **Option+T**) ile listeyi genişletir. Çok dar pencerelerde WhatsApp Web'in kendi yerleşimi devrede kalır.

### Ekran görüntüleri

[Açık tema demosu](store/light.png) · [Koyu tema demosu](store/dark.png)

### Elle kurulum

1. Kaynak dosyaları veya sürüm ZIP'ini indirip açın.
2. Tarayıcınızın uzantılar sayfasını açın. Chrome'da `chrome://extensions`, Edge'de `edge://extensions` adresini kullanabilirsiniz.
3. Geliştirici modunu açın, **Paketlenmemiş öğe yükle** seçeneğini seçin ve `manifest.json` dosyasının bulunduğu klasörü gösterin.
4. WhatsApp Web'i açın veya yenileyin. Düzen seçeneklerine tarayıcı araç çubuğundaki eklenti düğmesinden erişebilirsiniz.

Hedef tarayıcılar Chromium MV3 tabanlı Chrome, Edge, Brave, Opera, Vivaldi ve Arc'tır. Manifest Chrome 109 veya üstünü gerektirir. Arayüz tarayıcının Türkçe ve İngilizce dilini destekler. Diğer dillerde İngilizce gösterilir.

Eklenti ağ isteği göndermez ve veri toplamaz. Yerel tercihler için `storage` iznini kullanır ve yalnızca `https://web.whatsapp.com/*` adresinde çalışır. [Gizlilik politikası](PRIVACY.md) ve [MIT lisansı](LICENSE).

This independent extension is unaffiliated with WhatsApp or Meta.
