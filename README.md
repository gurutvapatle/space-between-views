# Space between Views

*Measuring what happens between the photos.*

[![Project page](https://img.shields.io/badge/Project-Page-2a78d6)](https://gurutvapatle.github.io/space-between-views/)
[![arXiv](https://img.shields.io/badge/arXiv-2612.04761-b31b1b)](https://arxiv.org/abs/2612.04761)
[![Data](https://img.shields.io/badge/Data-on%20request-1baf7a)](https://gurutvapatle.github.io/space-between-views/#request)
[![License](https://img.shields.io/badge/License-non--commercial%20research-lightgrey)](https://gurutvapatle.github.io/space-between-views/license.html)

[Gurutva Patle](https://gurutvapatle.github.io/)<sup>1</sup>, [Nilay Girgaonkar](https://nilzilla03.github.io)<sup>1</sup>, [Aayush Bansal](https://www.aayushbansal.xyz/)<sup>2</sup>, [Rajiv Soundararajan](https://ece.iisc.ac.in/~rajivs/#/)<sup>1</sup>  
<sup>1</sup>[Indian Institute of Science](https://www.iisc.ac.in/) · <sup>2</sup>[FourDee World](https://4dee.ai)

<p align="center"><img src="assets/readme/teaser.webp" width="720" alt="Fly-throughs of the Kitchen, Staircase Lounge and Salon scenes"></p>

<!-- ## News
- YYYY-MM: ...
-->

## The Pixophilia-IISc dataset at a glance

<table>
<tr><td><b>Scenes</b></td><td>9 real indoor scenes</td></tr>
<tr><td><b>Images</b></td><td>22,338 (PNG, 1000 × 1500, portrait)</td></tr>
<tr><td><b>Grid per scene</b></td><td>510 positions on a measured 17 × 5 × 6 grid, 25 cm apart (4 m × 1 m × 1.25 m)</td></tr>
<tr><td><b>Dense test lines</b></td><td>2 lines of 4 m, photographed every 1 cm</td></tr>
<tr><td><b>Trajectories</b></td><td>Near-plane and through-the-volume paths, every 1 cm</td></tr>
<tr><td><b>Off-grid views</b></td><td>About 100 per scene</td></tr>
</table>

<table>
<tr>
<td align="center"><img src="assets/scenes/scene-07-kitchen.webp" height="104"><br>Kitchen</td>
<td align="center"><img src="assets/scenes/scene-01-salon.webp" height="104"><br>Salon</td>
<td align="center"><img src="assets/scenes/scene-05-niche-room.webp" height="104"><br>Niche Room</td>
</tr>
<tr>
<td align="center"><img src="assets/scenes/scene-08-staircase-lounge.webp" height="104"><br>Staircase Lounge</td>
<td align="center"><img src="assets/scenes/scene-02-studio.webp" height="104"><br>Studio</td>
<td align="center"><img src="assets/scenes/scene-03-piano-lounge.webp" height="104"><br>Piano Lounge</td>
</tr>
<tr>
<td align="center"><img src="assets/scenes/scene-09-auditorium.webp" height="104"><br>Auditorium</td>
<td align="center"><img src="assets/scenes/scene-04-office.webp" height="104"><br>Office</td>
<td align="center"><img src="assets/scenes/scene-06-arched-hall.webp" height="104"><br>Arched Hall</td>
</tr>
</table>

## On the project page

[Walkthroughs](https://gurutvapatle.github.io/space-between-views/#walkthroughs) ·
[Dataset](https://gurutvapatle.github.io/space-between-views/#dataset) ·
[Capture](https://gurutvapatle.github.io/space-between-views/#capture) ·
[Configurations](https://gurutvapatle.github.io/space-between-views/#configurations) ·
[How to use](https://gurutvapatle.github.io/space-between-views/#how-to-use) ·
[Request access](https://gurutvapatle.github.io/space-between-views/#request) ·
[Findings](https://gurutvapatle.github.io/space-between-views/#between) ·
[Explore](https://gurutvapatle.github.io/space-between-views/#explore) ·
[Comparisons](https://gurutvapatle.github.io/space-between-views/#videos) ·
[Per-scene analysis](https://gurutvapatle.github.io/space-between-views/#per-scene)

## Getting the data

The dataset is available on request for non-commercial research and education.

1. Fill in the [request form](https://gurutvapatle.github.io/space-between-views/#request) on the project page and send the e-mail it prepares. Once the request is reviewed,
   you receive a download link: one zip per scene, named after the scene with `_` for spaces (for example `Staircase_Lounge.zip`, holding `Staircase_Lounge/images/`).
2. To use one of our camera configurations (line, plane, 3D grid, two views, view count or test set), open the
   [configuration viewer](https://gurutvapatle.github.io/space-between-views/#configurations), pick the scene and configuration, and copy or download its image list;
   the listed photos are in the scene's `images/` folder.

## Evaluation protocol

1. Estimate camera poses on the training and test images **together**, so all cameras share one frame.
2. Build the initial points from the **training views only**.
3. Train on the training images at full resolution.
4. Evaluate SSIM, PSNR and LPIPS on the held-out test images, and report the per-frame curve along lines and trajectories, not only the mean.

Details: [How to use](https://gurutvapatle.github.io/space-between-views/#how-to-use).

## License

The Pixophilia-IISc dataset is released under the [Pixophilia-IISc Dataset License Agreement](https://gurutvapatle.github.io/space-between-views/license.html), for academic and non-profit,
non-commercial research and education only. You may not redistribute the images or share them with others; other researchers request access
themselves. Commercial use needs a separate license: contact gurutvac@iisc.ac.in. The dataset is provided as is, without warranty of any kind,
and the authors and their institutions are not liable for any damage or loss arising from its use. Please cite the paper below in any work that uses it.
The project page uses [three.js](https://threejs.org/) (MIT License, see `assets/vendor/LICENSE-three.txt`).

## Acknowledgements

We thank the faculty and staff of [Netaji Subhas University of Technology (NSUT)](https://nsut.ac.in/en/home) for allowing us to capture two of the scenes in this dataset.

## Citation

```bibtex
@misc{patle2026space,
  title={Space between Views},
  author={Gurutva Patle and Nilay Girgaonkar and Aayush Bansal and Rajiv Soundararajan},
  year={2026},
  eprint={2612.04761},
  archivePrefix={arXiv},
  primaryClass={cs.CV},
  url={https://arxiv.org/abs/2612.04761}
}
```

Contact: gurutvac@iisc.ac.in
