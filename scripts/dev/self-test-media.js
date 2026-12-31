// SPDX-License-Identifier: GPL-3.0-only
// Makes the videos of the self-test (assets/self-test) and what to expect of them (media.json). They are ours: moving
// patterns drawn by FFmpeg, with the number of each frame as squares and eight known colors. Only needed when they change.
//
//   node scripts/dev/self-test-media.js        needs ffmpeg with libx264, libx265, libvpx-vp9 and libsvtav1
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const out = path.resolve(__dirname, "../../assets/self-test");
const SECONDS = 8, FPS = 60;
/** Relative to the picture. The bottom is left empty for the bar with "Stop". */
const PATTERN = {
	bits: { x: 0.04, y: 0.06, w: 0.06, h: 0.12, step: 0.077, count: 10 }, // the lowest bit first; two more: parity and always white
	colors: { x: 0.04, y: 0.62, w: 0.1, h: 0.16, step: 0.117, rgb: ["ffffff", "808080", "101010", "c02020", "20a040", "2040c0", "d0c020", "20b0c0"] },
};
const VIDEOS = [
	{ id: "h264-1080p60", codec: "h264", bits: 8, size: [1920, 1080], quick: true, codecs: "avc1.64002a", args: ["-c:v", "libx264", "-profile:v", "high", "-preset", "veryfast", "-crf", "31", "-pix_fmt", "yuv420p"] },
	{ id: "hevc-2160p60-10bit", codec: "hevc", bits: 10, size: [3840, 2160], quick: true, codecs: "hvc1.2.4.L153.B0", args: ["-c:v", "libx265", "-preset", "medium", "-crf", "40", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1", "-x265-params", "log-level=error"] },
	{ id: "vp9-1080p60", codec: "vp9", bits: 8, size: [1920, 1080], quick: false, codecs: "vp09.00.41.08", args: ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "52", "-row-mt", "1", "-cpu-used", "2", "-pix_fmt", "yuv420p"] },
	{ id: "av1-2160p60-10bit", codec: "av1", bits: 10, size: [3840, 2160], quick: false, codecs: "av01.0.13M.10", args: ["-c:v", "libsvtav1", "-preset", "6", "-crf", "58", "-pix_fmt", "yuv420p10le"] },
];

function filter([w, h]) {
	const box = ({ x, y, w: bw, h: bh, step }, i, color, enable) => `drawbox=x=${Math.round((x + step * i) * w)}:y=${Math.round(y * h)}:w=${Math.round(bw * w)}:h=${Math.round(bh * h)}:color=0x${color}:t=fill${enable ? `:enable='${enable}'` : ""}`;
	const { bits, colors } = PATTERN;
	const bit = (i) => `mod(floor(n/${2 ** i}),2)`;
	const parity = `mod(${Array.from({ length: bits.count }, (_, i) => bit(i)).join("+")},2)`;
	return [
		"format=gbrp",
		`drawbox=x=0:y=0:w=iw:h=${Math.round(0.24 * h)}:color=0x000000:t=fill`,
		...Array.from({ length: bits.count }, (_, i) => box(bits, i, "ffffff", bit(i))),
		box(bits, bits.count, "ffffff", parity), box(bits, bits.count + 1, "ffffff"),
		...colors.rgb.map((rgb, i) => box(colors, i, rgb)),
		`drawbox=x=0:y=${Math.round(0.84 * h)}:w=iw:h=${Math.round(0.16 * h) + 1}:color=0x101010:t=fill`,
		"scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int",
	].join(",");
}

fs.mkdirSync(out, { recursive: true });
const videos = VIDEOS.map(({ args, ...video }) => {
	const file = `${video.id}.${video.codec === "vp9" ? "webm" : "mp4"}`, full = path.join(out, file);
	console.log(`${file}...`);
	execFileSync("ffmpeg", ["-v", "error", "-y",
		"-f", "lavfi", "-i", `testsrc2=size=${video.size.join("x")}:rate=${FPS}:duration=${SECONDS}`,
		"-f", "lavfi", "-i", `sine=frequency=440:sample_rate=48000:duration=${SECONDS}`,
		"-vf", filter(video.size), ...args, "-g", String(FPS), "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
		...(video.codec === "vp9" ? ["-c:a", "libopus", "-b:a", "48k"] : ["-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart"]), "-ac", "2",
		"-map_metadata", "-1", "-fflags", "+bitexact", full], { stdio: "inherit" });
	const data = fs.readFileSync(full);
	console.log(`  ${(data.length / 1e6).toFixed(2)} MB`);
	return { ...video, file, fps: FPS, seconds: SECONDS, sha256: crypto.createHash("sha256").update(data).digest("hex") };
});
fs.writeFileSync(path.join(out, "media.json"), `${JSON.stringify({ pattern: PATTERN, videos }, null, "\t")}\n`);
