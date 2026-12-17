import AVFoundation
import CoreMedia
import Foundation

// Feeds NBRecorder the way the SDK does and checks the MP4 files it writes.
// Usage: recorder-test <hevc-clip.mp4> <output-dir>

setvbuf(stdout, nil, _IONBF, 0)
let clip = URL(fileURLWithPath: CommandLine.arguments[1])
let outputDirectory = URL(fileURLWithPath: CommandLine.arguments[2])
let stream = NBCameraStream()
var failures = 0

func wait<T>(_ body: @escaping () async throws -> T) throws -> T {
  let semaphore = DispatchSemaphore(value: 0)
  var result: Result<T, Error>!
  Task.detached {
    do { result = .success(try await body()) } catch { result = .failure(error) }
    semaphore.signal()
  }
  semaphore.wait()
  return try result.get()
}

/// Compressed HEVC samples, as a stream with the `hevc` codec delivers them.
func hevcSamples() throws -> [CMSampleBuffer] {
  try wait {
    let asset = AVURLAsset(url: clip)
    let track = try await asset.loadTracks(withMediaType: .video)[0]
    let reader = try AVAssetReader(asset: asset)
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: nil)
    reader.add(output)
    reader.startReading()
    var samples: [CMSampleBuffer] = []
    while let sample = output.copyNextSampleBuffer() {
      if CMSampleBufferGetNumSamples(sample) > 0, CMSampleBufferGetFormatDescription(sample) != nil {
        samples.append(sample)
      }
    }
    return samples
  }
}

/// Decoded frames, as a stream with the `raw` codec delivers them.
func rawSamples(count: Int, fps: Int32, start: CMTime) -> [CMSampleBuffer] {
  (0..<count).map { index in
    var pixels: CVPixelBuffer?
    CVPixelBufferCreate(nil, 360, 640, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, nil, &pixels)
    var format: CMVideoFormatDescription?
    CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: pixels!, formatDescriptionOut: &format)
    var timing = CMSampleTimingInfo(
      duration: CMTime(value: 1, timescale: fps),
      presentationTimeStamp: CMTimeAdd(start, CMTime(value: CMTimeValue(index), timescale: fps)),
      decodeTimeStamp: .invalid
    )
    var sample: CMSampleBuffer?
    CMSampleBufferCreateReadyWithImageBuffer(
      allocator: nil, imageBuffer: pixels!, formatDescription: format!, sampleTiming: &timing, sampleBufferOut: &sample
    )
    return sample!
  }
}

/// A 440 Hz tone in `format`.
func tone(_ format: AVAudioFormat, frames: AVAudioFrameCount, phase: inout Double) -> AVAudioPCMBuffer {
  let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames)!
  buffer.frameLength = frames
  let channels = Int(format.channelCount)
  for frame in 0..<Int(frames) {
    let value = 0.2 * sin(phase)
    phase += 2 * .pi * 440 / format.sampleRate
    for channel in 0..<channels {
      if let data = buffer.floatChannelData {
        data[channel][frame] = Float(value)
      } else if let data = buffer.int16ChannelData {
        // Interleaved int16: one buffer, channels side by side.
        data[0][frame * channels + channel] = Int16(value * 32767)
      }
    }
  }
  return buffer
}

struct Expectation {
  var videoCodec: FourCharCode
  var hasAudio: Bool
  var minimumDuration: Double
}

func check(
  _ name: String,
  video: [CMSampleBuffer],
  audioFormat: AVAudioFormat? = nil,
  audioClockOffset: Double = 0,
  expect: Expectation?
) {
  let url = outputDirectory.appendingPathComponent("\(name).mp4")
  try? FileManager.default.removeItem(at: url)
  let recorder = NBRecorder(url: url, includeAudio: audioFormat != nil, audioFormat: audioFormat)
  var phase = 0.0
  var audioTime = video.first.map { CMSampleBufferGetPresentationTimeStamp($0).seconds } ?? 0
  for sample in video {
    recorder.stream(stream, didReceive: VideoFrame(sampleBuffer: sample))
    let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
    while let format = audioFormat, audioTime < time {
      let buffer = tone(format, frames: 1024, phase: &phase)
      let timestamp = CMTime(seconds: audioTime + audioClockOffset, preferredTimescale: 48000)
      recorder.stream(stream, didReceive: AudioFrame(pcmBuffer: buffer, presentationTimeStamp: timestamp))
      audioTime += 1024 / format.sampleRate
    }
    // Real-time delivery, one frame per frame duration. The recorder drops frames the encoder
    // isn't ready for (as a live stream must), so feeding faster than the stream would loses
    // frames on slow machines, such as CI runners without a hardware H.264 encoder.
    let frameDuration = CMSampleBufferGetDuration(sample)
    usleep(useconds_t(frameDuration.isNumeric ? frameDuration.seconds * 1_000_000 : 2000))
  }

  let semaphore = DispatchSemaphore(value: 0)
  var outcome: Result<NBRecorder.Result, NBException>!
  recorder.finish { result in
    outcome = result
    semaphore.signal()
  }
  semaphore.wait()

  let failuresBefore = failures
  func fail(_ reason: String) {
    failures += 1
    print("✗ \(name): \(reason)")
  }

  guard let expect else {
    if case .success = outcome { fail("expected a failure") } else { print("✓ \(name): failed as expected") }
    return
  }
  guard case .success = outcome else {
    if case let .failure(error) = outcome { fail("\(error)") }
    return
  }
  do {
    let (codec, duration, audioDuration) = try wait {
      let asset = AVURLAsset(url: url)
      let videoTrack = try await asset.loadTracks(withMediaType: .video)[0]
      let format = try await videoTrack.load(.formatDescriptions)[0]
      let duration = try await videoTrack.load(.timeRange).duration.seconds
      let audioTracks = try await asset.loadTracks(withMediaType: .audio)
      let audioDuration = try await audioTracks.first?.load(.timeRange).duration.seconds
      return (CMFormatDescriptionGetMediaSubType(format), duration, audioDuration)
    }
    if codec != expect.videoCodec { fail("unexpected video codec") }
    if duration < expect.minimumDuration { fail("video is \(duration)s, expected ≥ \(expect.minimumDuration)s") }
    if expect.hasAudio {
      guard let audioDuration else { return fail("no audio track") }
      // The audio follows the video's timeline, even when its clock was elsewhere.
      if abs(audioDuration - duration) > 0.5 { fail("audio lasts \(audioDuration)s, video \(duration)s") }
    } else if audioDuration != nil {
      fail("unexpected audio track")
    }
    guard failures == failuresBefore else { return }
    print("✓ \(name): \(String(format: "%.2f", duration))s\(expect.hasAudio ? " with audio" : "")")
  } catch {
    fail("can't read the file: \(error)")
  }
}

let hevc = try hevcSamples()
let float16k = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16000, channels: 1, interleaved: false)!
let int48kStereo = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 48000, channels: 2, interleaved: true)!

// `hevc` streams are written as they arrive.
check("hevc", video: hevc, expect: Expectation(videoCodec: kCMVideoCodecType_HEVC, hasAudio: false, minimumDuration: 5))
check("hevc-audio", video: hevc, audioFormat: float16k,
      expect: Expectation(videoCodec: kCMVideoCodecType_HEVC, hasAudio: true, minimumDuration: 5))
// Starting between key frames waits for the next one.
check("hevc-midstream", video: Array(hevc.dropFirst(7)),
      expect: Expectation(videoCodec: kCMVideoCodecType_HEVC, hasAudio: false, minimumDuration: 3))
// `raw` streams are encoded to H.264; audio on another clock is lined up with the video.
check("raw-audio-other-clock",
      video: rawSamples(count: 72, fps: 24, start: CMTime(seconds: 1000, preferredTimescale: 600)),
      audioFormat: int48kStereo, audioClockOffset: -990,
      expect: Expectation(videoCodec: kCMVideoCodecType_H264, hasAudio: true, minimumDuration: 2.5))
// No frames, no file.
check("empty", video: [], expect: nil)

if failures > 0 {
  print("\(failures) check(s) failed")
  exit(1)
}
