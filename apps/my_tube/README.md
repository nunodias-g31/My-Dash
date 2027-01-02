# My Tube

![My Tube application icon](icon.png)

**Video in the car for the BMW G31 530e (iDrive 7, MGU): an unofficial client for YouTube, with the look of [My Dash](../my_dash).**

My Tube is a fork of **BCS TUBE 1.0.23** by BCS Automotive Solutions, itself a fork of **[RideTube](https://github.com/JustAnotherPU/ridetube)** by JustAnotherPU and its contributors. The player, the fetcher, search, feeds, downloads, captions, comments, the phone remote and the battery protection are theirs, kept as close to the original as possible. See [NOTICE](NOTICE).

It is not affiliated with, endorsed by or sponsored by YouTube, Google, BMW or BCS. You are responsible for following YouTube's Terms of Service, which do not provide for unofficial clients or downloads, and the laws where you drive. Using your account with an unofficial client is at your own risk.

**Tested in a simulator only.** My Tube has not run in a car yet.

**Experimental Store build available.** On an iDrive 7 MGU, add `nunodias-g31/My-Dash` with channel `branch:main` to the MGU Store, alongside the original dependency sources in Requirements below. Install **My Tube** with its `my-tube-d` dependency. The service is built and checked for ID7 in GitHub Actions; the app builds with the head unit's own SDK. Physical BMW validation is still pending. The centre screen, cluster and HUD video are intended for stationary evaluation.

## Interface previews

The following 1920 × 720 previews were rendered from the published My Tube 0.1.0 app code using its head-unit simulator and locally supplied sample data. The example thumbnails and playback frame are My Dash cockpit previews, not live YouTube results. These are development previews, not photographs or evidence of playback on a physical BMW.

### Home

![My Tube Home with recommended sample videos](../../docs/my-tube/home.webp)

### Search

![My Tube search results with example automotive videos](../../docs/my-tube/search.webp)

### Library

![My Tube library with Watch later, Playlists, History and Downloads](../../docs/my-tube/library.webp)

### Full-screen player

![My Tube player showing playback, seek, quality, captions and picture-size controls over a local sample frame](../../docs/my-tube/player.webp)

### Settings

![My Tube playback and driving settings, with video while driving switched off](../../docs/my-tube/settings.webp)

### Cluster and HUD

![My Tube parked-only cluster and HUD configuration, with size, position, edge fade and background options](../../docs/my-tube/cluster-hud.webp)

## What is different from BCS TUBE

- **My Dash's look:** tabs along the top, the same keys, letters and six colour themes, and a loading dial made of the blades of My Dash's *Turbina*.
- **Picture on the instrument cluster and the HUD**, set in the app itself (*Settings > Cluster and HUD*): on or off, size, position, edge fade, and whether everything else there is hidden. It goes over any skin or HUD while a video is in use. No other app is needed besides `cluster-render`.
- **Free for everyone, with no lock:** no activation, no licence check, no expiry, no particular store or car required by a check. BCS's lock, its store check and its logo are not included.
- **Nothing is sent to the developer:** there is no log server.
- **Driving:** see below.

## While driving

- **Cluster and HUD: never.** The picture is there only with the car parked, whatever any setting says. The app and the service both check it: an unknown speed counts as moving, and the picture goes at once when the car moves or the app goes quiet.
- **Centre screen: off by default.** *Video while driving* is for passengers, in a car coded for video in motion. It asks for agreement when it is switched on, and counts only once agreed to while parked. (In BCS TUBE it is on from the start.)
- Otherwise driving shows the podcast view, and the sound plays on.

## Requirements

- iDrive 7 with an MGU Store, its uplink, `mgu-render`, `mgu-deploy` and `mgu-python`, as RideTube.
- `jap-node22`, from RideTube's releases (source `JustAnotherPU/ridetube`).
- `cluster-render` 0.11.8, only for the cluster and the HUD.

## Folders

| Folder | What |
|---|---|
| `*.js`, `app.json` | the app. New here: `look.js` (My Dash's look), `screens_page.js` (the Cluster and HUD page) |
| `kit/` | the app kit as RideTube and BCS TUBE use it. It is not the repository's `kit/`, which lacks the pointer, page back, picture and video calls this app needs; `kit/tools/build.py` of the repository hands `my_tube` over to it |
| `service/` | `my-tube-d`, the service on the car. New here: `screens.js`, the picture on the cluster and the HUD |
| `service/ytdec-src/` | the video decoder |

## Build and test

```sh
python3 kit/tools/build.py my_tube --preview-only       # from the repository root; without --preview-only it needs BMW's oap-sdk from your own head unit
for t in runtime life loop parked nextpick freshhome qr ridetube; do node apps/my_tube/kit/tools/test_$t.js; done
cd apps/my_tube/service && node test/test_ytd.js && node test/test_screens.js && node test/test_proxy.js
(cd ytdec-src && make target)                           # the decoder for the head unit: needs Docker
MGU_STORE=<a clone of the MGU Store> ./build.sh         # packs the service
```

The [Build My Tube (ID7) GitHub Actions workflow](../../.github/workflows/my-tube-build.yml) runs the app simulator tests, the decoder build and its ABI checks, and the service tests using synthetic/local fixtures. It uses the official MGU Store packer at a pinned commit. A successful run saves the service archive, checksums and build provenance as an Actions artifact for review. It does not publish to the Store, include the BMW SDK or establish hardware/road validation. Live external media tests are deliberately excluded.

[GUIDE.md](GUIDE.md) is RideTube's guide, as BCS TUBE carries it, with the names changed.

## Licence

GPL-3.0-or-later ([LICENSE](LICENSE)); parts under their own licences ([THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES)). RideTube's author asks that it is not sold, charged for or bundled in a paid product. My Tube follows that wish.
