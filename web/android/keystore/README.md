# The sideload signing key

`sideload.p12` is a self-signed key made for exactly one purpose: signing the
Android APK that gets installed on a phone by hand, with no store involved.

- Store type **PKCS12**, file `sideload.p12`
- Alias **louisefit**, store and key password **louisefit** (in
  `keystore.properties` next to it, because the build has to read it)

It is committed on purpose: the same key on every build means a new APK installs
*over* the old one and keeps her data, instead of Android refusing it as a
different app. A key that lived only in CI would change on every run.

**This key must never be used for the Play Store or any other store.** If this
ever goes to a store, generate a fresh upload key and keep it out of the
repository. Nothing in this file is a secret worth protecting: it signs an app
that is only ever installed by hand, and anyone with the repository can already
build their own copy.
