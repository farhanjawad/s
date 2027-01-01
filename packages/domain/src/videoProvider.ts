export type VideoUpload = {
  uploadUrl: string;
  playbackUrl: string;
};

export interface VideoProviderInterface {
  createSignedUpload(videoId: string): Promise<VideoUpload>;
  getPlaybackUrl(videoId: string): Promise<string>;
  delete(videoId: string): Promise<void>;
}

export class StubVideoProvider implements VideoProviderInterface {
  async createSignedUpload(videoId: string): Promise<VideoUpload> {
    return { uploadUrl: `stub://upload/${videoId}`, playbackUrl: `stub://play/${videoId}` };
  }
  async getPlaybackUrl(videoId: string): Promise<string> {
    return `stub://play/${videoId}`;
  }
  async delete(videoId: string): Promise<void> {}
}
