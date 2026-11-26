# Chrome Web Store listing draft

**Approved name** · Compact Sidebar for WhatsApp Web

## English

**Single purpose** · Give WhatsApp Web a compact chat sidebar.

Keep more space for the conversation. Compact Sidebar puts chat filters in a vertical rail and reduces the conversation list to avatars with unread counts. Use the toolbar popup or Alt+T (Option+T on macOS) to switch the layout.

Independent extension. WhatsApp is a trademark of its respective owner.

## Türkçe

**Tek amaç** · WhatsApp Web sohbet kenar çubuğunu daraltmak.

Sohbete daha fazla alan ayırın. Compact Sidebar, filtreleri dikey bir çubuğa taşır ve sohbet listesini avatarlar ile okunmamış mesaj sayaçlarından oluşan dar bir şeride dönüştürür. Düzeni değiştirmek için eklenti menüsünü veya Alt+T (macOS’te Option+T) kısayolunu kullanın.

Bağımsız eklenti. WhatsApp, ilgili hak sahibinin markasıdır.

## Permission justifications

- `storage` saves layout preferences in local extension storage.
- `https://web.whatsapp.com/*` lets the content script attach to WhatsApp Web and update the sidebar on that site.

## Submission assets

- Store icon · `icons/icon128.png`
- Screenshots · `store/light.png` and `store/dark.png`, captured from the extension running on a local demo with fictional chats
- Small promotional tile · `store/promo.png`
- Privacy policy · use the public GitHub URL for [PRIVACY.md](../PRIVACY.md) after the repository is published
- ZIP · run `python package_extension.py` from the extension directory
