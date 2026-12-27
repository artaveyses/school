# Бесплатная установка на iPhone с Windows

EAS Simulator `.app` нельзя поставить на iPhone. Рабочий бесплатный вариант без платной Apple Developer команды:

1. Создать GitHub-репозиторий и отправить туда проект. Файл workflow не загружает Apple credentials и не требует GitHub secrets.
2. В GitHub открыть **Actions → Build unsigned iOS device IPA → Run workflow** и скачать artifact `SchoolHeadquarters-unsigned-ipa`.
3. На Windows установить Sideloadly с [официального сайта](https://sideloadly.io/), подключить iPhone по USB, выбрать скачанный IPA, ввести Apple ID непосредственно в Sideloadly и нажать Start.
4. Если iPhone попросит доверить разработчику, открыть **Настройки → Основные → VPN и управление устройством** и подтвердить профиль.

Бесплатная подпись действует 7 дней; потом приложение надо переподписать и установить снова. AltStore Classic может обновлять такие приложения через AltServer, если он работает на Windows-компьютере в той же сети. У бесплатного AltStore лимит — три sideload-приложения на устройстве. Подробности: [AltStore для Windows](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows), [срок действия](https://faq.altstore.io/altstore-classic/your-altstore), [Sideloadly FAQ](https://sideloadly.io/faq.html).

Workflow находится в `.github/workflows/ios-unsigned-ipa.yml`. Он использует macOS runner GitHub для компиляции iPhone target без подписи, затем упаковывает `.app` в IPA. Сам IPA на Windows подписывает Sideloadly бесплатной Apple ID. Для запуска workflow этот репозиторий сначала нужно отправить в GitHub; на локальной Windows-среде iOS target собрать нельзя.
